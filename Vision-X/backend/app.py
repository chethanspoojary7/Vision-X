import json
import os
import re
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

import cv2
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename

BASE = Path(__file__).resolve().parent
UPLOADS = BASE / os.getenv("UPLOAD_DIR", "uploads")
OUTPUTS = BASE / os.getenv("OUTPUT_DIR", "outputs")
DB_PATH = BASE / os.getenv("DATABASE_PATH", "species_finder.db")
SPECIESNET_MODEL_NAME = os.getenv(
    "SPECIESNET_MODEL",
    "kaggle:google/speciesnet/pyTorch/v4.0.3a/1",
)
MAX_MB = int(os.getenv("MAX_CONTENT_LENGTH_MB", "150"))
TRACKING_MIN_CONFIDENCE = 0.2
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}

for directory in (UPLOADS, OUTPUTS):
    directory.mkdir(parents=True, exist_ok=True)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_MB * 1024 * 1024
CORS(app)

speciesnet_model = None
speciesnet_detector = None
model_lock = threading.Lock()
inference_lock = threading.Lock()


@contextmanager
def db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        with con:
            yield con
    finally:
        con.close()


def init_db():
    with db() as con:
        con.execute(
            """CREATE TABLE IF NOT EXISTS species_scans (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                filename TEXT NOT NULL,
                country TEXT,
                detections TEXT NOT NULL,
                failures TEXT NOT NULL,
                annotated_filename TEXT NOT NULL,
                model_version TEXT,
                target_species TEXT,
                candidate_detection_count INTEGER NOT NULL DEFAULT 0
            )"""
        )
        columns = {row["name"] for row in con.execute("PRAGMA table_info(species_scans)")}
        if "target_species" not in columns:
            con.execute("ALTER TABLE species_scans ADD COLUMN target_species TEXT")
        if "candidate_detection_count" not in columns:
            con.execute(
                "ALTER TABLE species_scans ADD COLUMN "
                "candidate_detection_count INTEGER NOT NULL DEFAULT 0"
            )


init_db()


def get_speciesnet_model():
    global speciesnet_model
    if speciesnet_model is not None:
        return speciesnet_model
    with model_lock:
        if speciesnet_model is None:
            from speciesnet import SpeciesNet

            app.logger.info("Loading SpeciesNet model %s", SPECIESNET_MODEL_NAME)
            speciesnet_model = SpeciesNet(
                SPECIESNET_MODEL_NAME,
                components="all",
                geofence=True,
                multiprocessing=False,
            )
    return speciesnet_model


def get_speciesnet_detector():
    global speciesnet_detector
    if speciesnet_model is not None:
        return speciesnet_model
    if speciesnet_detector is not None:
        return speciesnet_detector
    with model_lock:
        if speciesnet_model is not None:
            return speciesnet_model
        if speciesnet_detector is None:
            from speciesnet import SpeciesNet

            app.logger.info("Loading SpeciesNet detector %s", SPECIESNET_MODEL_NAME)
            speciesnet_detector = SpeciesNet(
                SPECIESNET_MODEL_NAME,
                components="detector",
                multiprocessing=False,
            )
    return speciesnet_detector


def display_taxon(taxon):
    if not taxon:
        return None
    names = [name.strip() for name in str(taxon).split(";") if name.strip()]
    if not names:
        return str(taxon)
    name = names[-1].replace("_", " ")
    return name[:1].upper() + name[1:]


def normalize_match_text(value):
    return " ".join(re.findall(r"[a-z0-9]+", str(value).lower()))


def normalize_target_species(prompt):
    value = str(prompt or "").strip().lower()
    value = re.sub(r"[\s.,!?;:]+$", "", value)
    value = re.sub(r"^(?:please|can you|could you|would you)\s+", "", value)
    prefixes = (
        "please can you only detect ",
        "can you only detect ",
        "could you only detect ",
        "would you only detect ",
        "i want you to only detect ",
        "i want it to only detect ",
        "can you detect only ",
        "could you detect only ",
        "please only detect ",
        "please detect only ",
        "i want to only detect ",
        "i want to detect ",
        "i want to see ",
        "only detect ",
        "detect only ",
        "detect ",
        "only show ",
        "show only ",
        "show ",
        "only find ",
        "find only ",
        "find ",
        "only identify ",
        "identify only ",
        "identify ",
        "look for ",
        "please only mark ",
        "only mark ",
        "mark only ",
        "mark ",
        "only ",
    )
    for _ in range(5):
        prefix = next((item for item in prefixes if value.startswith(item)), None)
        if not prefix:
            break
        value = value[len(prefix):].strip()
    value = re.sub(r"\s+(?:only|please)$", "", value)
    value = re.sub(r"^(?:the|a|an)\s+", "", value)
    target = normalize_match_text(value)
    return "" if target in {"animal", "animals", "species"} else target


def target_matches_label(target_species, taxon, name):
    target = normalize_match_text(target_species)
    if not target:
        return False

    variants = {target}
    if target.endswith("ies") and len(target) > 3:
        variants.add(target[:-3] + "y")
    if target.endswith("es") and len(target) > 2:
        variants.add(target[:-2])
    if target.endswith("s") and not target.endswith("ss"):
        variants.add(target[:-1])
    if target.endswith("ves") and len(target) > 3:
        variants.add(target[:-3] + "f")
        variants.add(target[:-3] + "fe")

    taxonomy = str(taxon or "").split(";")[1:]
    candidate_text = normalize_match_text(" ".join([str(name or ""), *taxonomy]))
    return any(
        re.search(rf"(?:^| ){re.escape(variant)}(?: |$)", candidate_text)
        for variant in variants
    )


def format_detections(prediction, target_species=None):
    detections = []
    for detection in prediction.get("detections") or []:
        raw = detection.get("raw_classifications") or {}
        raw_classes = raw.get("classes") or []
        raw_scores = raw.get("scores") or []
        raw_candidates = list(zip(raw_classes, raw_scores))
        processed = detection.get("processed_classification") or {}
        taxon = processed.get("class")
        source = processed.get("source")
        taxon_label = str(taxon).split(";")[-1].strip().lower() if taxon else ""
        is_detector_label = source == "detector" or taxon_label == "animal"
        classification = (
            {
                "taxon": taxon,
                "name": display_taxon(taxon),
                "score": processed.get("score"),
                "source": source,
            }
            if taxon and not is_detector_label
            else None
        )
        alternatives = []
        for label, score in raw_candidates:
            if label == (classification or {}).get("taxon"):
                continue
            alternatives.append(
                {
                    "taxon": label,
                    "name": display_taxon(label),
                    "score": score,
                }
            )
            if len(alternatives) == 5:
                break

        formatted = {
            "category": detection.get("label"),
            "confidence": detection.get("conf"),
            "bbox": detection.get("bbox"),
            "classification": classification,
            "alternatives": alternatives,
        }
        if target_species and classification and target_matches_label(
                target_species, classification["taxon"], classification["name"]
            ):
            formatted["target_match"] = {
                "taxon": classification["taxon"],
                "name": classification["name"],
                "score": classification["score"],
                "is_primary_prediction": True,
            }
        detections.append(formatted)
    return detections


def annotate_image(image_path, detections, output_path):
    image = cv2.imread(str(image_path))
    if image is None:
        raise ValueError("The uploaded file could not be decoded as an image.")
    height, width = image.shape[:2]

    for detection in detections:
        bbox = detection.get("bbox")
        if not bbox or len(bbox) != 4:
            continue
        x, y, box_width, box_height = bbox
        x1 = max(0, min(width - 1, round(x * width)))
        y1 = max(0, min(height - 1, round(y * height)))
        x2 = max(0, min(width - 1, round((x + box_width) * width)))
        y2 = max(0, min(height - 1, round((y + box_height) * height)))
        cv2.rectangle(image, (x1, y1), (x2, y2), (44, 177, 119), 2)

        target_match = detection.get("target_match")
        classification = detection.get("classification")
        if target_match:
            label = target_match["name"]
            if not target_match["is_primary_prediction"]:
                label = f"Possible {label}"
            score = target_match.get("score")
        else:
            label = classification["name"] if classification else detection["category"]
            score = classification.get("score") if classification else detection.get("confidence")
        text = f"{label} {score:.2f}" if isinstance(score, (float, int)) else str(label)
        cv2.putText(
            image,
            text,
            (x1, max(20, y1 - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (44, 177, 119),
            2,
            cv2.LINE_AA,
        )

    if not cv2.imwrite(str(output_path), image):
        raise RuntimeError(f"Could not save annotated image: {output_path}")


@app.get("/api/health")
def health():
    return jsonify(
        status="ok",
        model_loaded=speciesnet_model is not None,
        detector_loaded=speciesnet_model is not None or speciesnet_detector is not None,
        model_name=SPECIESNET_MODEL_NAME,
    )


@app.post("/api/species/image")
def identify_species():
    if "file" not in request.files:
        return jsonify(error="Attach an image in the 'file' field"), 400
    uploaded = request.files["file"]
    if not uploaded.filename:
        return jsonify(error="No filename provided"), 400

    filename = secure_filename(uploaded.filename)
    if not filename or Path(filename).suffix.lower() not in IMAGE_EXTENSIONS:
        return jsonify(error="Supported images: JPG, PNG, WEBP, BMP, TIF, TIFF"), 400

    country = request.form.get("country", "").strip().upper() or None
    if country and (len(country) != 3 or not country.isalpha()):
        return jsonify(error="Country must be a 3-letter ISO alpha-3 code, e.g. IND"), 400

    target_prompt = request.form.get("target_species", "").strip()
    if len(target_prompt) > 120:
        return jsonify(error="Target request must be 120 characters or fewer"), 400
    target_species = normalize_target_species(target_prompt) or None
    if target_prompt and not target_species:
        return jsonify(
            error="Enter one animal name, such as 'tiger' or 'only detect tigers'"
        ), 400

    saved_path = UPLOADS / f"{uuid.uuid4().hex}_{filename}"
    uploaded.save(saved_path)
    if cv2.imread(str(saved_path)) is None:
        saved_path.unlink(missing_ok=True)
        return jsonify(error="The uploaded file could not be decoded as an image"), 400

    try:
        with inference_lock:
            predictor = get_speciesnet_detector()
            predictions = predictor.predict(
                filepaths=[str(saved_path)],
                country=country,
                run_mode="single_thread",
                progress_bars=False,
                max_classifications_per_detection=5,
            )
        if not predictions or not predictions.get("predictions"):
            raise RuntimeError("SpeciesNet returned no prediction for the image")

        prediction = predictions["predictions"][0]
        all_detections = format_detections(prediction, target_species)
        candidate_detection_count = len(all_detections)
        detections = (
            [detection for detection in all_detections if detection.get("target_match")]
            if target_species
            else all_detections
        )
        scan_id = uuid.uuid4().hex[:12]
        created_at = datetime.now().isoformat(timespec="seconds")
        annotated_filename = f"{scan_id}_species.jpg"
        annotated_path = OUTPUTS / annotated_filename
        annotate_image(saved_path, detections, annotated_path)
        failures = prediction.get("failures") or []
        model_version = prediction.get("model_version")

        with db() as con:
            con.execute(
                """INSERT INTO species_scans
                (id, created_at, filename, country, detections, failures,
                 annotated_filename, model_version, target_species,
                 candidate_detection_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    scan_id,
                    created_at,
                    filename,
                    country,
                    json.dumps(detections),
                    json.dumps(failures),
                    annotated_filename,
                    model_version,
                    target_species,
                    candidate_detection_count,
                ),
            )

        return jsonify(
            id=scan_id,
            created_at=created_at,
            filename=filename,
            country=country,
            target_species=target_species,
            detections=detections,
            detection_count=len(detections),
            candidate_detection_count=candidate_detection_count,
            failures=failures,
            model_version=model_version,
            annotated_url=f"/api/files/{annotated_filename}",
        )
    except Exception as exc:
        app.logger.exception("SpeciesNet inference failed")
        return jsonify(error="Species identification failed", details=str(exc)), 500


@app.post("/api/species/frame")
def detect_frame():
    if "file" not in request.files:
        return jsonify(error="Attach a frame image in the 'file' field"), 400
    uploaded = request.files["file"]
    if not uploaded.filename:
        return jsonify(error="No filename provided"), 400

    filename = secure_filename(uploaded.filename)
    if not filename or Path(filename).suffix.lower() not in IMAGE_EXTENSIONS:
        return jsonify(error="The frame must be a supported image"), 400

    frame_path = UPLOADS / f"{uuid.uuid4().hex}_{filename}"
    try:
        uploaded.save(frame_path)
        if cv2.imread(str(frame_path)) is None:
            return jsonify(error="The frame could not be decoded as an image"), 400

        identify_animals = request.form.get("identify_animals") == "true"
        with inference_lock:
            if identify_animals:
                predictor = get_speciesnet_model()
                predictions = predictor.predict(
                    filepaths=[str(frame_path)],
                    run_mode="single_thread",
                    progress_bars=False,
                    max_classifications_per_detection=3,
                )
            else:
                predictor = get_speciesnet_detector()
                predictions = predictor.detect(
                    filepaths=[str(frame_path)],
                    run_mode="multi_thread",
                    progress_bars=False,
                )
        if not predictions or not predictions.get("predictions"):
            raise RuntimeError("SpeciesNet returned no prediction for the frame")

        prediction = predictions["predictions"][0]
        detections = [
            detection
            for detection in format_detections(prediction)
            if (detection.get("confidence") or 0) >= TRACKING_MIN_CONFIDENCE
        ]
        return jsonify(
            detections=detections,
            model_version=prediction.get("model_version"),
        )
    except Exception as exc:
        app.logger.exception("Video frame detection failed")
        return jsonify(error="Frame detection failed", details=str(exc)), 500
    finally:
        frame_path.unlink(missing_ok=True)


@app.get("/api/history")
def history():
    with db() as con:
        rows = con.execute(
            "SELECT * FROM species_scans ORDER BY created_at DESC LIMIT 100"
        ).fetchall()
    scans = []
    for row in rows:
        detections = json.loads(row["detections"])
        scans.append(
            {
                "id": row["id"],
                "created_at": row["created_at"],
                "filename": row["filename"],
                "country": row["country"],
                "target_species": row["target_species"],
                "detections": detections,
                "detection_count": len(detections),
                "candidate_detection_count": row["candidate_detection_count"],
                "failures": json.loads(row["failures"]),
                "model_version": row["model_version"],
                "annotated_url": f"/api/files/{row['annotated_filename']}",
            }
        )
    return jsonify(scans)


@app.get("/api/files/<name>")
def get_file(name):
    filename = secure_filename(name)
    path = OUTPUTS / filename
    if not filename or not path.is_file():
        return jsonify(error="File not found"), 404
    return send_from_directory(OUTPUTS, filename)


if __name__ == "__main__":
    print(f"Species Finder API running at http://127.0.0.1:5055")
    print(f"SpeciesNet model will load on first image: {SPECIESNET_MODEL_NAME}")
    app.run(debug=False, port=5055)
