# Vision X

A full-stack wildlife photo identification app built around Google's SpeciesNet. Upload a camera-trap image to detect animals and view species predictions, confidence, alternative classifications, and annotated output.

## What it does
- Identifies animals in wildlife images with SpeciesNet's detector/classifier ensemble.
- Displays per-detection bounding boxes, species/taxon predictions, confidence, and alternative labels.
- Accepts a target-animal request such as “only detect tigers” and shows matching predictions.
- Optionally accepts a 3-letter ISO alpha-3 country code to enable SpeciesNet geofencing.
- Saves recent results and annotated images locally.

Predictions are model estimates, not verified biological observations. Review uncertain results before using them for research or conservation decisions.

## Run on Windows
Requirements: Python 3.11 or 3.12, Node.js 18+, and an internet connection for the first SpeciesNet model download.

1. Install backend dependencies:
   ```powershell
   cd backend
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Start the API:
   ```powershell
   python app.py
   ```
3. In a second terminal:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
4. Open the Vite URL (usually http://localhost:5173), choose an image, optionally enter one target animal and its capture country, then run identification.

Target mode filters SpeciesNet's predictions after analysis; it does not steer or retrain the model. The app marks matches from lower-ranked predictions as possible rather than confirmed.

The first identification downloads SpeciesNet's model resources from Kaggle and the detector weights from its upstream source; this can take several minutes. Later requests reuse the locally cached weights. Set `SPECIESNET_MODEL` in the backend environment to select another official SpeciesNet model identifier.

## Attribution
SpeciesNet is maintained by Google's Camera Traps AI team and is released under Apache-2.0. It uses MegaDetector for animal/person/vehicle localization and a SpeciesNet classifier for taxonomic classification. See [docs/MODEL_SETUP.md](docs/MODEL_SETUP.md) for links and citation details.

## Project layout
- `backend/app.py`: SpeciesNet inference API, image annotation, and SQLite history
- `frontend/src/`: Vision X interface
- `docs/`: methodology, evaluation template, and model setup
