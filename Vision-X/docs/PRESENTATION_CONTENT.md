# Vision X - Presentation Content

## Slide 1: Title

**Vision X**  
Wildlife Detection and Tracking for Camera-Trap Media

**Chethan.s**  
Department: MCPAI

## Slide 2: Problem Statement

Camera traps and field cameras collect large volumes of images and videos. Reviewing every frame manually is repetitive and time-consuming.

Vision X is a review assistant that helps users quickly locate animals, people, and vehicles, view likely wildlife classifications, and organize results for later checking.

It does not replace a wildlife expert or produce verified scientific records.

## Slide 3: Project Objectives

- Reduce the effort required to review wildlife media.
- Detect objects in still images, uploaded videos, and live camera frames.
- Suggest likely taxonomic labels for detected wildlife.
- Show detections visually with bounding boxes and confidence scores.
- Support optional target-animal and geographic filtering.
- Save still-image scan results and annotated images locally.

## Slide 4: How the System Works

1. The user opens the React web interface.
2. The user uploads an image or video, or starts the live camera.
3. The Flask API validates the input and sends it to SpeciesNet.
4. MegaDetector localizes animals, people, vehicles, and other supported broad categories.
5. SpeciesNet predicts a taxonomic label for each detected region.
6. Vision X adds boxes and labels, then stores still-image results for later review.

## Slide 5: Still-Image Identification

- Supported formats: JPG, JPEG, PNG, WEBP, BMP, TIF, and TIFF.
- The app validates that the upload is a readable image.
- It displays multiple detections and their approximate locations.
- It shows the primary processed taxon and up to five alternative classifications.
- It creates an annotated copy with boxes and labels.
- It stores the scan, detections, failures, country, target, and model information in SQLite.

## Slide 6: Video and Live-Camera Tracking

- Uploaded videos are sampled once per second and analyzed frame by frame.
- Live camera frames are sent to the backend periodically for real-time detection.
- Temporary track IDs help follow detections between nearby frames.
- The interface overlays synchronized boxes and predicted names during playback.
- Track IDs do not recognize individuals and may change when objects are missed or move.
- Browser camera permission is required for live tracking.
- Sampled frames are processed for display and deleted after inference; tracking frames are not saved to scan history.

## Slide 7: Target Animal and Country Options

- A target request, such as “only detect tigers,” filters detections after analysis.
- Vision X keeps detections whose primary processed prediction matches the target.
- Target filtering does not retrain or steer SpeciesNet.
- Matches found only in lower-ranked alternatives are displayed as possible matches.
- An ISO alpha-3 country code, such as IND or USA, provides geographic context.
- The country value uses SpeciesNet geofencing and must reflect the actual capture location.

## Slide 8: Understanding the Results

- **Bounding box:** Indicates the approximate location of a detected region.
- **Detection confidence:** Indicates the score associated with object localization.
- **Processed taxon:** Indicates the model's main taxonomic prediction.
- **Taxon confidence:** Indicates the score for the predicted classification.
- **Alternatives:** Additional candidate labels, not additional confirmed observations.
- **Annotated image:** Displays boxes and labels on the original image.

Confidence scores are model estimates, not guarantees. Results should be checked by a person before being used as confirmed wildlife observations.

## Slide 9: Technology Stack

- **Frontend:** React 18, Vite, Axios, Lucide icons, Recharts.
- **Backend:** Python, Flask, Flask-CORS.
- **Computer vision:** Google's SpeciesNet Python package.
- **Localization model:** MegaDetector for animals, people, and vehicles.
- **Taxonomic classification:** SpeciesNet classifier.
- **Database:** SQLite for recent still-image scans.
- **Storage:** Local folders for uploaded files and annotated results.

## Slide 10: System Architecture

- **Presentation layer:** Overview dashboard, image identification, tracking, and scan-history views.
- **Application layer:** React handles media selection and playback; Flask exposes the REST API.
- **Inference layer:** SpeciesNet performs detection and classification.
- **Data layer:** SQLite stores metadata and detections; the file system stores media outputs.
- **Model resources:** SpeciesNet weights are downloaded on first use and reused from the local cache.

## Slide 11: Core Computer-Vision Concepts

- **Object detection:** Finds objects and reports their bounding boxes.
- **Image classification:** Predicts a taxonomic label for a detected region.
- **Pre-trained model inference:** Applies an existing model to new media without training a new model.
- **Geofencing:** Uses capture country to contextualize SpeciesNet predictions.
- **Temporary tracking:** Associates nearby detections across consecutive frames.
- **Post-processing:** Filters target matches and generates annotated outputs.

## Slide 12: Limitations

- Predictions may be uncertain, incomplete, or incorrect.
- A detected animal may receive a broad label instead of a species.
- Blank, human, vehicle, unknown, and animal labels are valid possible outputs.
- Track IDs do not provide identity recognition.
- Live tracking may have latency, and longer videos may take several minutes to analyze.
- Image quality, distance, lighting, occlusion, and weather can affect results.
- The project has not performed an independent accuracy evaluation on an expert-labelled local dataset.

## Slide 13: Conclusion

Vision X combines a modern web interface with Google's SpeciesNet model to make wildlife-media review faster and more organized.

The application supports still-image identification, uploaded-video tracking, live-camera tracking, target filtering, geographic context, and local scan history.

It is a useful research and field-review assistant, but every prediction remains an estimate that must be validated by a qualified reviewer before scientific or conservation use.
