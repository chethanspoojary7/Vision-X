# Project Documentation

## Title
Vision X: Wildlife and Camera-Trap Detection

## Introduction
Motion-triggered wildlife cameras collect large volumes of images. Reviewing each image manually can be time-consuming. Vision X integrates Google's SpeciesNet to help users review animal detections and model-generated taxonomic predictions.

## Objectives
1. Integrate the upstream SpeciesNet detector/classifier ensemble.
2. Accept camera-trap image uploads and display annotated detections.
3. Present predicted taxa, confidence scores, and alternative classifications.
4. Allow optional country-aware geofencing.
5. Retain recent results and annotated images locally for review.

## Proposed system
A React interface sends images to a Flask API. The API lazily loads SpeciesNet, runs image inference, annotates normalized detection boxes, and stores result metadata in SQLite. SpeciesNet model weights are downloaded and cached by the upstream package on first use.

## System requirements
Software: Python 3.11/3.12, Node.js 18+, SpeciesNet, Flask, OpenCV, React, Vite, SQLite. An internet connection is needed for the initial model download.

## Modules
- SpeciesNet model loading and inference
- Image upload and validation
- Species/taxon results and annotated images
- Optional country geofencing
- SQLite identification history

## Limitations
- Model predictions are estimates and can be incorrect; expert confirmation is required for validated observations.
- Performance depends on image quality, species representation, camera placement, and geography.
- Geofencing is only as accurate as the provided location and upstream geographic rules.
- The app currently accepts still images, not video or bulk folders.
- Initial use requires downloading model resources and can be slow.

## Future scope
- Batch image processing and CSV/JSON export
- Camera-trap sequence review
- User-managed target-species lists
- Curated evaluation on local, expert-labelled datasets
- Deployment packaging and GPU configuration

## Conclusion
Vision X demonstrates integration of a pretrained wildlife-identification ensemble into a web application. Its outputs support image triage and review but should not be treated as confirmed biological records without expert validation.
