# Results (fill using your actual test run)

> Do not invent model accuracy or performance numbers. Separate observed application behavior from evaluation on labelled data.

## Test environment
- OS:
- Python version:
- CPU/GPU:
- SpeciesNet model identifier:
- Country code supplied (if any):

## Application tests
| Test | Input | Expected | Observed | Pass/Fail |
|---|---|---|---|---|
| Image upload | Camera-trap JPG | Taxonomic predictions and annotated image | | |
| Country filter | Image with known capture country | Geofenced prediction where supported | | |
| History | Multiple image scans | Results retained in SQLite | | |
| Invalid upload | Unsupported or corrupt file | Clear validation error | | |
| First model load | First inference with network | Model resources downloaded and loaded | | |

## Model evaluation (only with expert-labelled data)
- Dataset, geography, and split:
- Number of images:
- Species/taxa evaluated:
- Per-class precision and recall:
- Confusion matrix:
- Inference time/image and device:
- Known failure cases:

## Qualitative observations
- Correctly identified taxa:
- Incorrect or overly broad classifications:
- Missed animals:
- False detections:
- Image-quality and lighting limitations:
- Geographic coverage limitations:

## Conclusion
Summarize measured application behavior and evaluation results. SpeciesNet predictions must be reviewed before being treated as verified wildlife observations.
