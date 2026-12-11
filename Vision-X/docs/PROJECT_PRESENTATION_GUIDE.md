# Vision X: Project Presentation Guide

**Presented by: Chethan.s**  
**Department: MCPAI**

## 1. The project in one sentence

Vision X helps a person review camera-trap photos by locating animals, suggesting their likely taxonomic identity, and showing the results on the image.

## 2. The problem it addresses

Camera traps can collect many images, and manually checking every image takes time. Vision X is a review aid: it can highlight animal detections and offer an initial prediction so a person can focus their attention.

It does not replace a wildlife expert. Predictions should be checked before being used as confirmed research or conservation records.

## 3. What a user can do

- Upload or drag and drop a still image.
- Ask to mark one animal, for example, “only mark zebras.”
- Optionally provide the country where the photo was captured.
- View detected animals, predicted taxa, confidence scores, and an annotated image.
- Reopen recent scans and their saved results.
- Upload and track uploaded video clips or start live-camera tracking.

Still-image scans are saved to local history. Uploaded-video and live-camera tracking frames are processed for playback and are not saved to scan history.

## 4. How an image is processed

1. **Image selection:** The user chooses a supported image file.
2. **Animal localization:** SpeciesNet uses MegaDetector to find objects such as animals, people, and vehicles. For each detection, it returns a bounding box and a detection score.
3. **Taxonomic classification:** SpeciesNet classifies each detected region and returns its most likely processed taxon, along with raw alternative candidates where available.
4. **Optional location context:** If the user supplies the actual capture country, SpeciesNet can apply geographic filtering. This may result in a broader taxonomic label.
5. **Optional target filtering:** If the user asks for a particular animal, Vision X keeps only detections whose primary processed taxon matches that target. The model still analyzes the image; the target request filters its results afterward.
6. **Results and review:** The app draws boxes and labels on the image and saves the scan for later review.

## 5. Deep-learning and computer-vision concepts used

### Object detection

Object detection answers **“where is an object, and what broad kind of object is it?”** The detector can return multiple objects in one image. Each object has a bounding box and a detection confidence score.

### Image classification

Classification answers **“what does this detected region most likely contain?”** SpeciesNet predicts a taxonomic label for detected regions. It may return a species, a broader group, or a non-specific label when it cannot identify the animal more precisely.

Detection and classification are different. An animal can be detected successfully even when its species is uncertain.

### Combined model pipeline

SpeciesNet combines localization and taxonomic classification. The first stage identifies regions to inspect; the classification stage predicts what those regions may contain. This is why the app can show more than one animal and can provide separate detection and taxon scores.

### Pre-trained model and inference

Vision X uses a pre-trained SpeciesNet model. **Inference** means applying an already-trained model to a new image to produce predictions. This project integrates the model; it does not train or fine-tune the model on a new dataset.

### Taxonomy and hierarchical predictions

Animal names belong to a hierarchy, from broader groups to more specific taxa. When the evidence or location rules do not support a specific species label, the result may stay at a broader level, such as a family. A broad label is not the same as a precise species identification.

### Confidence scores

The interface distinguishes:

- **Detection confidence:** confidence associated with locating an object.
- **Taxon confidence:** the model's score for its taxonomic prediction.

A score is a model output, not proof that the prediction is correct. Image quality, lighting, distance, occlusion, and how well the animal is represented by the model can affect results.

### Post-processing and target filtering

The target-animal field is a result filter, not a conversational AI prompt to the model. The app compares the requested target with each detection's primary processed taxon and marks only matching detections. Lower-ranked alternative guesses are not used to create target boxes.

For example, “only mark zebras” does not make the classifier better at recognizing zebras; it asks the app to show only detections whose top processed prediction matches zebra.

## 6. What the results mean

- A box means the detector found an object in that region.
- A species or taxon name is a model prediction, not a verified observation.
- A broad label means the model did not provide a more specific processed identification.
- Alternative labels are other candidates, not additional confirmed species.
- With a target request, no boxes may be shown if no primary predictions match.

SpeciesNet's supported classes and the quality of the input image limit what it can identify. This project has not independently measured the model's accuracy on a labeled local wildlife dataset, so do not claim a particular accuracy percentage.

## 7. A short demo outline

1. Open **Identify species**.
2. Select or drag in a camera-trap image.
3. Optionally enter a target animal, such as “only mark zebras.”
4. If known, enter the true capture country.
5. Run identification and explain one box, its taxon prediction, and the two different confidence scores.
6. Open **Recent scans** to show that results can be reviewed again.

For a fair demonstration, use an image whose capture location is known, and explain that uncertain predictions need human review.

## 8. Suggested presentation script

> Hello. My project is Vision X, a tool for reviewing camera-trap images. Camera traps can produce many images, so checking every image manually can take a long time. The user uploads an image, and SpeciesNet first locates objects such as animals. It then predicts a taxonomic label for each detected region. The app displays bounding boxes, prediction scores, and an annotated image, and it saves scans so they can be reviewed later.
>
> The user can also request a target, such as “only mark zebras.” This does not change or retrain the model; it filters the results so only detections whose primary prediction matches the requested animal are marked. A capture country can optionally be supplied for geographic filtering.
>
> The main deep-learning concepts are object detection, image classification, pre-trained model inference, confidence scores, and hierarchical taxonomy. A detection is not necessarily a correct species identification, so the results are intended to assist human review, not replace it.

## 9. Questions you may be asked

### Does it detect more than one animal in a photo?

Yes. The detector can return multiple detections, and the app can show a box for each one.

### Does the target field make the model search differently?

No. The model processes the image as usual. The app then keeps only detections whose primary processed prediction matches the requested target.

### Does this project train its own deep-learning model?

No. It uses a pre-trained SpeciesNet model and runs inference on user-provided images. This project does not train or fine-tune SpeciesNet.

### Why might it say “Animal” or show a family instead of a species?

The detector may be confident that an animal is present while the classifier is uncertain about the exact species. It may therefore return a broader taxonomic group or a general label.

### Does a high confidence score guarantee a correct answer?

No. It is the model's score, not a guarantee. Predictions should be checked, especially for scientific or conservation use.

### What does the country option do?

It provides capture-location context for SpeciesNet's geographic filtering. The country must be the actual location where the photo was taken; the app does not infer it.

### Has the project proven the model's accuracy?

No. The project demonstrates the image-review workflow, but it does not include an independent accuracy evaluation on expert-labeled images. A proper evaluation would use representative labeled data and report metrics such as per-class precision and recall.

## 10. Useful terms

| Term | Simple meaning |
|---|---|
| Computer vision | Methods that help computers interpret images |
| Object detection | Finding objects and their locations in an image |
| Bounding box | A rectangle showing an object's approximate location |
| Classification | Predicting the label or category of an image region |
| Taxonomy | The hierarchy used to group and name living things |
| Inference | Using a trained model to make predictions on new data |
| Confidence score | A score produced by the model for a detection or prediction |
| Geofencing | Using a supplied location to constrain or contextualize predictions |
