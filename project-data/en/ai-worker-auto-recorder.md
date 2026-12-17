---
slug: ai-worker-auto-recorder
title: "ROBOTIS AI Worker: Autonomous Data Collection Pipeline"
description: I combined grasp estimation with rule-based motion planning so the ROBOTIS AI Worker can pick up objects and save successful episodes automatically. I collected 319 successful demonstrations in 400 attempts in Isaac Lab. A Vision-Language-Action (VLA) policy trained on that dataset achieved a 62.5% grasp success rate in a 40-position evaluation.
period: 2026.09–11
team: Personal project
role: ""
card:
  imageAlt: "An Autonomous Data Collection Pipeline title card, then a click on the target bottle in the web UI that starts Auto Pick, then an 8x-speed Isaac Lab scene where the AI Worker reaches for bottles at different positions"
overview: Vision-Language-Action (VLA) models and imitation learning have made precise robot control possible, but collecting high-quality training data through manual teleoperation takes considerable time and money. I extended ROBOTIS's open-source software with a grasp estimation model and rule-based motion planning so the AI Worker could pick up objects on its own and save only successful episodes. In about six hours, the pipeline logged 800 attempts and saved 629 successful demonstrations (2.98 hours of recorded footage, a 78.6% success rate). I adjusted the simulated cameras using real photographs and retrained on 557 new demonstrations. The second physical test recorded 10 successes in 16 trials (62.5%) with a nearby bottle and its label facing forward.
demo:
  type: video
  src: ../assets/videos/ai-worker-auto-record-hero.mp4
  poster: ../assets/images/ai-worker-auto-record-hero-poster.webp
  autoplay: true
  alt: During automatic data collection, the AI Worker picks up a bottle in Isaac Lab while RViz shows grasp candidates (2x). Three side-by-side trials then show the physical robot grasping and lifting a green tea bottle at different positions (4x).
---

## Pipeline

### Data Collection

I built an eight-stage automatic collection pipeline, from grasp candidate selection through recording, as a personal project on top of ROBOTIS's open-source software. Cyclo Intelligence handles data collection and management, and Cyclo Control handles motion planning and control.

Clicking a bottle in the browser generates grasp candidates from the surrounding point cloud, then triggers the approach, grasp, lift and recording sequence. An attempt is saved as a training demonstration only if the bottle is lifted at least 3.5 cm, held for 0.5 seconds and the recording is saved.

<div class="media-grid media-grid-natural"><figure class="feature-media"><img src="../assets/images/ai-worker-cyclo-intelligence.webp" alt="ROBOTIS Cyclo software stack with Cyclo Intelligence highlighted, covering data collection, data curation and model inference" loading="lazy"></figure><figure class="feature-media"><img src="../assets/images/ai-worker-cyclo-control.webp" alt="ROBOTIS Cyclo software stack with Cyclo Control highlighted, covering tool center point control, MoveJ joint control and collision avoidance" loading="lazy"></figure></div>

![Four stages of automatic recording: target selection, grasp inference, motion generation, and execution with recording. Camera images and joint states are saved through cyclo_data](../assets/images/ai-worker-auto-record-pipeline.webp)

#### Detailed system diagram

![A browser click reaches auto_recorder_node in cyclo_intelligence. GraspNet candidates from grasp_server trigger an eight-step sequence in the AI Worker controllers, while cyclo_data records sensor data and commands](../assets/images/ai-worker-auto-record-architecture.webp)

#### Collecting bottle grasps

<video controls autoplay muted loop playsinline preload="metadata" aria-label="Automatic collection at 8x speed. The AI Worker repeatedly attempts to pick up the bottle at different table positions in Isaac Lab"><source src="../assets/videos/ai-worker-auto-recorder-8x.mp4" type="video/mp4"></video>

I fixed the bottle positions in a five-row, eight-column grid and ran ten attempts per position for each grasp candidate generator.

![Top-down view of the 40 test positions in Isaac Lab. All bottles are visible to show the grid, and each trial used one bottle](../assets/images/ai-worker-fixed40-locations.webp)

I received feedback that GraspNet produced inconsistent grasps. I added CenterPose as a second way to generate a grasp pose for the selected bottle and compared the two under the same conditions.

| | GraspNet (GSNet) | CenterPose with a fixed grasp rule |
| --- | --- | --- |
| Input | Point cloud around the selected point | Color and depth images |
| Output | Multiple six-degree-of-freedom grasp poses with scores | Bottle's 3D bounding box, used to find its center |
| Grasp orientation | Estimated for each candidate | Fixed rule for upright bottles |
| Object assumption | No bottle-specific assumption | Upright bottle |
| Collision check | Point-cloud filter | Inverse kinematics (IK) validation only |
| Inference | GPU (CUDA) | CPU (ONNX Runtime) |

For upright-bottle collection, I used the center estimated by CenterPose with a fixed grasp orientation. This decision followed checks of estimated tilt and repeated grasp variation.

## GR00T training and inference

### Training

Training NVIDIA GR00T N1.7 on one RTX 5090 (32 GB) ran out of memory at the first optimizer step. Fused AdamW still exceeded available memory with the frozen language and vision backbone in 32-bit floating point (FP32).

I loaded the frozen backbone in 16-bit floating point (BF16) and used fused AdamW. Of the model's 3.14 billion parameters, I trained about 1.62 billion in the connector and action generator.

Training completed 150,000 steps with a batch size of 8 and a learning rate of 0.0001.

The curves show training loss averaged over 1,000-step intervals for the policies trained on 310 GraspNet demonstrations and 319 CenterPose demonstrations. Mean loss over the final 10,000 steps was 0.00241 and 0.00224, respectively. These are training losses; grasp performance is measured in the evaluation below.

![GR00T N1.7 training loss for 310 GraspNet demonstrations and 319 CenterPose demonstrations. Both curves decrease through 150,000 steps; each point is a 1,000-step mean on a logarithmic vertical axis](../assets/images/ai-worker-training-loss.webp)

### Inference & Evaluation

Both policies output actions at 15 Hz for a 100 Hz control loop, with the Savitzky–Golay chunk filter disabled. Evaluation conditions and results are shown below.

### Data Quality: GraspNet vs CenterPose

| | GraspNet | CenterPose |
| --- | --- | --- |
| Successful grasps | 310/400 (77.5%) | 319/400 (79.8%) |
| X = 0.295 m (farthest row) | **18/80** | 9/80 |
| X = 0.340 m | 53/80 | **70/80** |
| X = 0.385, 0.430 and 0.475 m | 239/240 | 240/240 |
| Grasp position variation at the same location (median / 90th percentile) | 3.5 mm / 8.5 mm | **0.3 mm / 0.9 mm** |
| Grasp orientation variation at the same location (median / 90th percentile) | 2.6° / 8.9° | **0.0° / 0.0°** |
| Median maximum lift height | 5.3 cm | 5.4 cm |
| Median time per attempt | 28.6 s | 27.6 s |

I grouped the target grasp poses from successful attempts by location. I measured position variation using standard deviation and orientation variation as the angular deviation from the mean orientation. The analysis used locations with at least two successes, covering 34 for GraspNet and 32 for CenterPose.

![Two heatmaps compare successful grasps across 40 positions. GraspNet does better in the farthest row at X = 0.295 m, CenterPose does better at X = 0.340 m, and both are nearly perfect across the three closest rows](../assets/images/ai-worker-grasp-success-grid.webp)

In 169 of the 171 failed attempts, inverse kinematics rejected every candidate while computing arm joint angles for the target pose. Failures clustered in the farthest row (27 successes in 160 attempts). Every attempt at X = 0.430 m and X = 0.475 m succeeded.

### Detailed CenterPose Validation

**The pose of an upright bottle came out tilted.** The bottle always stood upright, yet the height axis estimated by CenterPose leaned away from vertical. I measured this angle by position across 398 CenterPose attempts in the experiment above.

The center of the closest row had a median tilt of 7.9°, and the end of the farthest row had the largest, 35.7°. Tilt also grew toward both ends of the same row (closest row: 7.9° at the center, 21.0° at the end). Over all 398 attempts, the correlation between tilt and distance to the camera was 0.87. The two scenes below are the median attempts at each position. I re-rendered each scene to build a point cloud from depth and overlaid the uncorrected CenterPose estimate on both views.

![Each row shows one position, with the head-camera image on the left and a colored point cloud on the right, both overlaid with the CenterPose box and pose axes. At the center of the closest row (0.62 m from the camera), the box fits the bottle in the image with 7.9° tilt and floats slightly above the bottle in the point cloud. At the end of the farthest row (0.79 m), the box tilts 35.7° in the image and floats in the air far from the bottle in the point cloud](../assets/images/ai-worker-centerpose-camera-cloud.webp)

Farther positions are also viewed from a shallower angle, so the effects of distance and viewing angle could not be separated. For this reason, the final grasp did not use the CenterPose rotation. It used the estimated center with a fixed orientation rule for upright bottles.

![The same two positions as above, with the raw PnP box as a gray dashed line and the corrected box in solid orange. The corrected box sits at the depth-corrected position and stands upright along the robot base axes, and the red, green, and blue axes show the fixed gripper orientation. Unlike the gray box floating and tilted in the air, the orange box stands on the table right behind the visible bottle surface. The horizontal distance to the bottle center drops from 3.7 cm to 0.5 cm at the center of the closest row and from 18.3 cm to 2.6 cm at the end of the farthest row](../assets/images/ai-worker-centerpose-corrected.webp)

**A bottle-only model cannot fit poses beyond standing cylinders.** CenterPose trains a separate network for each category, and the released weights are split by the nine Objectron categories.
The model I used is bottle-only weights trained on bottle videos. I swapped only the object at the same spot, or laid the bottle down.

Standing cylinders got a correct box height axis even from the bottle model (coffee can 0.88 at 3°, mug 0.74 at 7°, green tea bottle 7°).
Bags were detected as bottles but their axis tilted 21–26°, and the bowl was off by 66°. The jelly bag (0.23) and the lying bottle (0.01) fell below the 0.3 threshold.

![Eight scenes with only the object swapped at the same table spot, in two groups of four. In each group the top row overlays the CenterPose keypoint box on head-camera crops, and the bottom row draws the 3D box from PnP on the same keypoints with each object's real size, using the PnP position and rotation as is, on the point cloud. Red, green and blue lines are the estimated pose's x axis, height axis and z axis. The standing bottle (0.84, 7°), coffee can (0.88, 3°) and mug (0.74, 7°) have boxes standing in the same direction as the object. The peanut bag (0.37, 25°) and roasted chestnut bag (0.44, 21°) have tilted boxes, and the jelly bag (0.23, 26°) is below threshold. The white bowl's box (0.62, 66°) floats tilted above the bowl, and the lying bottle's dashed box (0.01, 83°) sinks below the table](../assets/images/ai-worker-centerpose-objects.webp)

**Small bottles in the image were missed.** With the full 672 × 376 image as input, the bottle model detected zero of nine bottle views. Cropping around the bottle raised detection to nine of nine. During collection at 1280 × 720, the bottle was approximately 160–180 px tall and was detected.

![The projected centers of nine markers align with the rendered positions within 0.52–0.90 px](../assets/images/ai-worker-centerpose-camera-check.webp)

## Results 1: Sim-to-Sim and motion smoothing

### Sim-to-Sim VLA

I tested whether policies trained on automatically collected demonstrations could grasp the bottle and return to the starting pose. The policies trained on 310 GraspNet and 319 CenterPose demonstrations were each evaluated three times at the same 40 collection positions. Each trial lasted 30 seconds, with 15 Hz policy actions, 100 Hz control and the Savitzky–Golay chunk filter disabled.

Success was scored automatically from joint and object state logs. Return required each joint of the grasping arm to be within 0.1 rad of its starting position, using the median over the final second. Grasp evidence came from a stable, obstructed gripper closure or a lift of at least 1 cm; final gripper state, bottle height and tilt were used to check retention.

| Training demonstrations | Grasp-and-return successes | Success rate |
| --- | --- | --- |
| GraspNet | 88/120 | 73.3% |
| CenterPose | 95/120 | 79.2% |

The CenterPose policy succeeded seven more times in this evaluation. Both policies had fewer successes in the row farthest from the robot.

![GraspNet and CenterPose grasp-and-return success counts on the same table background, with smoothing OFF and 100 Hz control. Each of 40 positions was tested three times: GraspNet achieved 88/120 and CenterPose 95/120. The robot is at the bottom; the farthest row totals are 7/24 and 8/24](../assets/images/ai-worker-policy-return-grid.webp)

### Reducing wrist jitter

The GraspNet policy sometimes shook as the gripper approached the bottle. I applied a second-order Savitzky–Golay filter with a nine-sample window to each predicted action chunk before alignment and interpolation. I repeated the same 40-position test with three attempts per position.

| Demonstrations | Filter off | Filter on |
| --- | --- | --- |
| GraspNet | 88/120 (73.3%) | 98/120 (81.7%) |
| CenterPose | 95/120 (79.2%) | 95/120 (79.2%) |

> [!info]- Wrist commands, motion and results by position
>
> The filter reduced abrupt changes within the same 15 Hz command sequence.
>
> ![Raw and smoothed wrist targets for one chunk](../assets/images/ai-worker-smoothed-chunk-15hz.webp)
>
> These two 30-second trials started from the same scene. The unfiltered policy on the left missed the lift. The filtered policy on the right lifted the bottle.
>
> ![GraspNet trial without and with smoothing](../assets/videos/ai-worker-savgol-trial.mp4 "../assets/images/ai-worker-savgol-trial-poster.webp")
>
> ![Grasp-and-return successes out of three per position with smoothing enabled for each policy](../assets/images/ai-worker-savgol-100hz.webp)

## Results 2: Grasp evaluation on the physical robot (Sim-to-Real)

### Picking up a green tea bottle (first physical test)

**Successful grasps: 0/10**

![The AI Worker gripper moves back and forth beside the green tea bottle without grasping it (2× speed).](../assets/videos/ai-worker-real-miss.mp4 "../assets/images/ai-worker-real-miss.webp")

### Visual Domain Gap

The camera positions and fields of view differed. I matched the simulated camera poses and fields of view to the physical setup using the table edges and grippers as references.

**Physical robot**

![Grippers and table edges in the physical wrist and head camera views](../assets/images/ai-worker-camera-real.png)

**Simulated camera views before and after adjustment**

![Original views above and adjusted views below, linked by a downward arrow. The table fills more of the head view and more of each gripper is visible in the wrist views.](../assets/images/ai-worker-camera-comparison.png)

I retrained the policy on 557 successful grasps collected in the adjusted simulation.

> [!info]- Analysis and adjustments
>
> #### Camera geometry
>
> I repositioned and rotated the head camera and narrowed its field of view. I rotated both wrist cameras and widened their fields of view while keeping their positions fixed.
>
> | Camera | Horizontal FOV | Shift | Rotation |
> | --- | ---: | ---: | ---: |
> | Head | 103.5° → 79.2° | 13.88 mm | 9.22° |
> | Left wrist | 60.4° → 78.8° | 0 mm | 3.36° |
> | Right wrist | 60.4° → 79.4° | 0 mm | 4.48° |
>
> **Camera views at the same joint angles in RViz**
>
> ![Original and adjusted camera frustums in RViz](../assets/images/ai-worker-rviz-frustums.png)
>
> **Adjustments by axis**
>
> <table class="camera-offsets">
> <thead>
> <tr><th rowspan="2" scope="col">Camera</th><th colspan="3" scope="colgroup">Translation (mm)</th><th colspan="3" scope="colgroup">Rotation (°)</th></tr>
> <tr><th scope="col">X</th><th scope="col">Y</th><th scope="col">Z</th><th scope="col">X</th><th scope="col">Y</th><th scope="col">Z</th></tr>
> </thead>
> <tbody>
> <tr><th scope="row">Head</th><td>+7.02</td><td>−2.64</td><td>−11.68</td><td>+0.82</td><td>+9.17</td><td>−0.31</td></tr>
> <tr><th scope="row">Left wrist</th><td>0</td><td>0</td><td>0</td><td>−0.90</td><td>+0.76</td><td>+3.13</td></tr>
> <tr><th scope="row">Right wrist</th><td>0</td><td>0</td><td>0</td><td>+2.97</td><td>+0.07</td><td>+3.35</td></tr>
> </tbody>
> </table>
>
> **Camera positions and orientations in RViz**
>
> ![Head, left wrist and right wrist camera axes before and after calibration. Only the head camera origin moved.](../assets/images/ai-worker-rviz-axes.png)
>
> #### Lighting and table color
>
> The simulated table looked redder than the real one. I adjusted the lighting, color balance and table material, then compared median red, green and blue (RGB) values in corresponding tabletop regions of the head camera images.
>
> | Tabletop region | R | G | B |
> | --- | ---: | ---: | ---: |
> | Real | 170 | 157 | 108 |
> | Simulation before adjustment | 166 | 113 | 81 |
> | Simulation after adjustment | 174 | 161 | 113 |
>
> <span class="table-view"><strong>Real</strong><span>![Physical table with a yellow-brown surface](../assets/images/ai-worker-table-color.png)</span></span><span class="table-view"><strong>Before</strong><span>![Reddish simulated table before adjustment](../assets/images/ai-worker-table-color.png)</span></span><span class="table-view"><strong>After</strong><span>![Simulated table closer to the real table’s yellow-brown color](../assets/images/ai-worker-table-color.png)</span></span>
>
> #### Bottle brightness
>
> Raising saturation also intensified the colors of the table. For a separate test, I set saturation to 1.0 and adjusted the dome light and background colors. I then varied only the bottle texture multiplier.
>
> **Mean brightness in fixed head camera regions (0–255)**
>
> | Region | Original (1.0×) | Adjusted (1.6×) |
> | --- | ---: | ---: |
> | Bottle body | 61.8 | 77.6 (+26%) |
> | Table | 128.5 | 128.5 |
>
> **Bottle texture multiplier of 1.0× (left) and 1.6× (right)**
>
> ![Original bottle texture](../assets/images/ai-worker-brightness-baseline.png)![Bottle texture scaled by 1.6](../assets/images/ai-worker-brightness-bottle_160.png)
>
> #### Data collection and augmentation
>
> I adjusted the simulated camera poses and fields of view using the physical robot’s camera images. I then collected new CenterPose demonstrations with the bottle orientation fixed.
>
> | Collection condition | Successful demonstrations |
> | --- | ---: |
> | Four lighting settings | 348 |
> | Six changes to robot position or heading | 166 |
> | Brighter bottle texture | 43 |
> | Total | 557 |
>
> **Data collection**
> I reran the grasps with the adjusted cameras and recorded the head and both wrist views alongside robot states and actions at 15 Hz.
>
> **2D augmentation**
> During training I varied the crop and color of recorded frames while keeping the robot states and actions unchanged. I padded each view to a square, resized it to 256 × 256, randomly cropped 95% and resized it back. [ColorJitter](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.ColorJitter.html) varied saturation between 0.5× and 1.5×. Inference used a center crop with color jitter disabled.
>
> **Training data**
>
> The single-dataset policy used only the 557 new demonstrations. The mixed policy sampled the new dataset with probability 0.9 and the previous 319 CenterPose demonstrations with probability 0.1.
>
> #### Simulation test
>
> I used the same policy trained for 150,000 steps and changed only the camera settings. Lighting and the initial robot pose stayed fixed for two trials at each of 40 positions per setting.
>
> ![Two camera configurations feed the same policy in matched scenes for a bottle lift test](../assets/images/ai-worker-camera-test.svg)
>
> A lift counted if the bottle rose at least 5 mm for 0.5 seconds within 30 seconds. The test did not require a return to the initial pose.
>
> | Camera settings | Successful lifts |
> | --- | ---: |
> | Original | 17/80 (21.25%) |
> | Adjusted | 56/80 (70.0%) |
>
> The video shows the first trial at p21. The maximum lift was 0 mm with the original cameras and 50.1 mm with the adjusted cameras.
>
> #### Simulated grasps with original (left) and adjusted (right) cameras at 2× speed
>
> ![Simulated grasps at 2× speed. The gripper misses the bottle with the original cameras on the left and lifts it with the adjusted cameras on the right.](../assets/videos/ai-worker-camera-ab.mp4 "../assets/images/ai-worker-camera-ab.webp")

### Second physical test

The robot succeeded in **10 of 16 trials (62.5%)** with a nearby upright bottle and the label facing forward.

- The first successful grasp plays at 4× speed. The other 15 trials play together at 3× speed.
- In the grid, green borders mark successful grasps and light red borders mark misses.

![AI Worker lifts a green tea bottle, followed by a five-column grid showing nine successful lifts and six failed grasps.](../assets/videos/ai-worker-real-picks.mp4 "../assets/images/ai-worker-real-picks.webp")

## Failure Analysis & Limitations

### Return failures occurred on opposite sides

The single-dataset policy sometimes grasped on the left but failed to return to its starting pose. The mixed policy returned on the left but sometimes failed to return on the right.

> [!info]- Testing the possible causes
>
> I plan to repeat mirrored trials at equal distances, score returns separately after successful grasps and compare commanded and measured joint positions during the return.

### Generalization beyond the test setup

Arm jitter affected some trials.

The physical evaluation covered one upright green tea bottle at close range. I plan to vary distance and label direction independently before testing other shapes and orientations. I also plan to separate joint-limit and collision failures in simulation and compare filter windows of five, seven and nine samples.

## Code

ROBOTIS software used as the foundation for the automatic collection pipeline.

[GitHub · Cyclo Intelligence](https://github.com/ROBOTIS-GIT/cyclo_intelligence)
