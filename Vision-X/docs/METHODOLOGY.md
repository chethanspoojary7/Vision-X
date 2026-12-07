# Methodology

## 1. Problem definition
Provide a simple interface for identifying wildlife in camera-trap images and reviewing the model's detections and taxonomic predictions.

## 2. Model
The application uses Google's SpeciesNet Python package with its default crop-classification model. SpeciesNet combines MegaDetector to locate animals, people, and vehicles with a classifier trained to predict more than 2,000 species, higher-level taxa, and non-animal labels. Model resources are downloaded and cached by SpeciesNet on first use; this project does not train or redistribute model weights.

## 3. Inference workflow
1. The user selects or drops a JPG, PNG, WEBP, BMP, TIF, or TIFF image.
2. The Flask API validates the image and saves an input copy.
3. SpeciesNet runs its detector/classifier ensemble in single-thread mode for the image.
4. The API returns detections, processed taxa, raw alternatives, confidence scores, and any component failure indicators.
5. Normalized bounding boxes are drawn on an annotated image.
6. Results and the annotated file location are stored in SQLite.

## 4. Geographic filtering
The user may provide an ISO alpha-3 country code. When present, SpeciesNet applies its geofencing logic and can roll an unsupported species-level result up to a broader taxonomic level. Location metadata must reflect the actual image source; no location is inferred by this application.

## 5. Evaluation and limitations
This project does not independently evaluate SpeciesNet's accuracy. Model confidence is not a guarantee of correctness, and some images may be classified only to a broad taxonomic group or as blank, human, vehicle, animal, or unknown. Before scientific or conservation use, evaluate on representative, expert-labelled images from the target region and report per-class precision, recall, and error cases. Have a qualified reviewer confirm observations.
