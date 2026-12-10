# Vision X - Presentation Content

## Slide 1: Title

**Vision X**  
Wildlife Identification from Camera-Trap Images

## Slide 2: Project Overview

Vision X is a web application that helps users review wildlife images. It analyzes an uploaded image, identifies objects and likely animal types, and presents the results in a clear visual format.

## Slide 3: How the Project Works

1. The user uploads or drops a supported image.
2. The application checks that the file is a valid image.
3. An image-analysis pipeline locates objects and predicts labels for detected regions.
4. The application draws boxes and labels over the image.
5. The results are displayed and saved so they can be reviewed later.

## Slide 4: Main Features

- Upload JPG, PNG, WEBP, BMP, or TIFF images.
- View multiple detections and their locations in one image.
- See predicted animal labels and confidence scores.
- Request a specific animal to filter the displayed detections.
- Optionally provide the country where the image was captured.
- Browse previous scans and open their annotated images.

## Slide 5: Understanding the Results

- **Bounding box:** Shows the approximate location of a detected object.
- **Predicted label:** Shows the most likely category for that region.
- **Detection confidence:** Indicates the score associated with locating an object.
- **Label confidence:** Indicates the score associated with the predicted category.
- **Annotated image:** Displays detections and labels directly on the original image.

Confidence scores are estimates, not guarantees. Results should be checked by a person, especially before being used as confirmed wildlife observations.

## Slide 6: Target Animal and Location Options

- A target-animal request filters the results to show matching detections.
- It does not change how the image is analyzed.
- The optional country value provides geographic context for classification.
- The country should reflect where the image was actually captured.

## Slide 7: Application Components

- **Frontend:** Provides the image upload, scan results, overview, and scan history.
- **Backend API:** Validates images, runs the analysis pipeline, prepares detections, and creates annotated images.
- **Local database:** Stores scan details for later review.
- **File storage:** Keeps uploaded images and annotated results.

## Slide 8: Conclusion

Vision X brings image upload, wildlife detection, visual results, optional filtering, and scan history together in one application. It helps make camera-trap image review more organized and efficient, while keeping people involved in checking uncertain predictions.
