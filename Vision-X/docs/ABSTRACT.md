# Abstract

Camera-trap images provide valuable wildlife observations, but manually reviewing large image collections is time-consuming. This project presents Vision X, a web application integrating Google's SpeciesNet wildlife-identification ensemble. The application accepts a camera-trap image, runs object detection and taxonomic classification, and presents predicted labels, confidence scores, alternatives, and annotated detections.

SpeciesNet combines object localization with species classification and may return a species, a broader taxonomic group, or labels such as animal, blank, human, vehicle, or unknown. Users may optionally provide the capture country to enable the model's geographic filtering. The application stores inference results and annotated images locally for review.

The project focuses on integrating an upstream pretrained model into a usable web workflow; it does not train SpeciesNet. Predictions are estimates and require validation by a qualified reviewer before use as confirmed wildlife observations.

Keywords: Camera Traps, Wildlife, Species Identification, SpeciesNet, Computer Vision, Object Detection, Flask, React, Conservation.
