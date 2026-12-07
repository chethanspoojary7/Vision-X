# SpeciesNet Setup

## Model
This application uses Google's [SpeciesNet](https://github.com/google/cameratrapai) package and its default crop-classification model:

`kaggle:google/speciesnet/pyTorch/v4.0.3a/1`

SpeciesNet combines MegaDetector object localization with a classifier that predicts animal taxa. The results can include species-level labels or broader taxa when the model is less certain. It may also return blank, human, vehicle, animal, or unknown classifications.

## Installation and downloads
Install the backend dependency with:

```powershell
cd backend
pip install -r requirements.txt
```

Model resources download automatically on the first image identification. Keep an internet connection available for that first run. The downloaded files are cached by SpeciesNet/KaggleHub for subsequent runs; model binaries are not stored in this project. Configure a different official model identifier with `SPECIESNET_MODEL` if needed.

## Location filtering
The UI accepts an optional ISO 3166-1 alpha-3 country code, such as `IND` or `USA`. When supplied, SpeciesNet applies its geographic rules and may roll a prediction up to a broader taxonomic level. Do not enter a country unless it accurately describes where the photo was captured.

An animal detection is not necessarily a species identification. When the classifier is uncertain, the app shows the top candidate species as unconfirmed possibilities and keeps detector confidence separate from taxon confidence. SpeciesNet's supported taxa and image conditions also limit which animals it can identify reliably.

## Target-animal filter
Enter a request such as `only detect tigers` before submitting an image. SpeciesNet still analyzes the full image; the app keeps and annotates only detections whose top processed taxon matches the requested animal. Lower-ranked alternatives are not boxed, to avoid marking other animals based on weak guesses. This is a result filter, not a natural-language model prompt, and it cannot improve the classifier's accuracy.

## License and citation
The CameraTrapAI repository declares Apache-2.0. Model resources may have their own usage terms; review the [SpeciesNet model card](https://www.kaggle.com/models/google/speciesnet) before deployment. MegaDetector is an upstream dependency in the ensemble; review its [license and model documentation](https://github.com/agentmorris/MegaDetector).

Suggested citation:

> Gadot, T., Istrate, Ș., Kim, H., Morris, D., Beery, S., Birch, T., & Ahumada, J. (2024). To crop or not to crop: Comparing whole-image and cropped classification on a large dataset of camera trap images. *IET Computer Vision*, 18(8), 1193–1208.
