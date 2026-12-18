---
slug: ai-worker-auto-recorder
title: "Autonomous Data Collection Pipeline with ROBOTIS AI Worker"
description: I combined deep learning for grasp pose estimation with rule-based motion planning so the ROBOTIS AI Worker could pick up objects and automatically save successful demonstrations for imitation learning and vision-language-action models.
period: 2026.09–11
team: Personal project
role: ""
card:
  imageAlt: The Autonomous Data Collection Pipeline title screen leads into a click on a bottle that starts Auto Pick. At 8× speed, AI Worker reaches for bottles at different positions in Isaac Lab.
overview: |-
  Vision-language-action (VLA) models and imitation learning enable precise robot control. Collecting high-quality demonstrations by manually operating the robot is expensive and time-consuming.

  I added grasp pose estimation and rule-based motion planning to open-source software from ROBOTIS. The AI Worker picks up bottles in simulation and saves only successful demonstrations.

  In about six hours, the pipeline recorded 629 successful demonstrations in 800 attempts (2.98 hours of footage, 78.6% success). A policy trained entirely on automatically collected simulation data lifted the bottle in **10 of 16 trials on the physical robot (62.5%)**.

demo:
  type: video
  src: ../assets/videos/ai-worker-auto-record-hero.mp4
  poster: ../assets/images/ai-worker-auto-record-hero-poster.webp
  autoplay: true
  portraitSrc: ../assets/videos/ai-worker-auto-record-portrait.mp4
  portraitPoster: ../assets/images/ai-worker-auto-record-portrait.webp
  alt: AI Worker picks up a bottle in Isaac Lab while RViz displays grasp candidates at 2× speed. Three simultaneous views show the physical robot lifting a green tea bottle at different positions at 4× speed.
---

## Pipeline

I extended the open-source software from ROBOTIS to automate data collection from target selection to saving the recording.
When a user clicks an object on screen, the pipeline calculates a grasp pose and motion path, then sends target poses to the existing Cyclo Control system.
During the grasp, the pipeline records camera images, robot states and actions. It saves only successful attempts.

![The four stages I implemented appear in blue above the existing Cyclo Control system in gray. A click selects the bottle, a gripper marks the chosen pose in the point cloud, a path shows the planned motion and a recording icon marks the saved demonstration.](../assets/images/ai-worker-auto-record-pipeline.webp)

> [!info]- Robot Operating System 2 (ROS 2) nodes and topics
>
> ![A click reaches auto_recorder_node in cyclo_intelligence. The ai_worker controller uses GraspNet predictions from grasp_server to execute an eight-stage grasp while cyclo_data records sensor readings and commands.](../assets/images/ai-worker-auto-record-architecture.webp)

### Data collection

Task — Pick up the green tea bottle on the table.

- 40 positions × 10 attempts per position in Isaac Lab, for 400 attempts per grasp model

<video controls autoplay muted loop playsinline preload="metadata" aria-label="Front view of AI Worker repeatedly reaching for a bottle at different positions on the table in Isaac Lab at 8× speed"><source src="../assets/videos/ai-worker-auto-recorder-8x.mp4" type="video/mp4"></video>

**Collection results by grasp model**

| Grasp model | Successful demonstrations / attempts |
| --- | ---: |
| GraspNet | 310 / 400 |
| CenterPose | 319 / 400 |

> [!info]- Data quality comparison of GraspNet and CenterPose
>
> #### 1. Two ways to determine a grasp pose
>
> **GraspNet (GSNet)**
> Predicts a six-degree-of-freedom grasp pose from a 3D point cloud, including the gripper’s position and orientation.
> (Figure from the GraspNet-1Billion paper, Fang et al., CVPR 2020)
>
> ![The network encodes a point cloud, scores approach directions with ApproachNet and groups points into cylindrical regions for OperationNet and ToleranceNet.](../assets/images/ai-worker-graspnet-architecture.webp)
>
> **CenterPose**
> Estimates an object’s 3D bounding box and pose from a single color image.
> (Figure from the NVIDIA Isaac ROS CenterPose documentation)
>
> ![Red 3D boxes and colored pose axes outline a cereal box and a handheld bottle in two single-image CenterPose estimates.](../assets/images/ai-worker-centerpose-output.webp)
>
> #### 2. Collection results by position
>
> ![Two 5 × 8 grids over the table show successful grasps out of ten per position. GraspNet recorded 310 successes and CenterPose 319. The robot is at the bottom of each grid.](../assets/images/ai-worker-grasp-success-grid.webp)
>
> Of the 171 failures, 169 occurred during inverse kinematics, where the system calculates the arm joint angles needed to reach the target pose.
>
> **Positions where the grasp method affected the outcome**
>
> - At positions 1–4, only CenterPose succeeded in all ten attempts at each position.
> - At positions 5–7, only GraspNet succeeded.
>
> At some positions, the solver could find no joint angles for the horizontal grasp used with CenterPose. GraspNet proposed a downward tilt that let the robot grasp the bottle at those same positions.
>
> ![Two views of each gripper pose at positions 1–7 show the horizontal CenterPose approach and the approach angles selected by GraspNet.](../assets/images/ai-worker-grasp-direction-reach.webp)
>
> #### 3. Variation in GraspNet poses
>
> I scored candidates within 10 cm of the click. I lowered the score as the distance from the click increased or the approach angle deviated further from the robot’s forward direction.
>
> Grasp poses varied even at the same bottle position. GraspNet randomly samples the input point cloud, and I used a different random seed for each attempt.
>
> **Grasp pose variation by position**
>
> ![Both grids use the same scales for position and orientation variation. Gray cells have fewer than two successes. A marks p30 near the median orientation variation and B marks p38 at the maximum.](../assets/images/ai-worker-grasp-consistency.webp)
>
> **Ten grasps at each of two positions (CenterPose in orange, GraspNet in blue)**
>
> ![Four synchronized views rotate around fixed target poses from ten successful trials per model at A and B. A bottle provides a size reference.](../assets/videos/ai-worker-grasp-consistency-rotation.mp4 "../assets/images/ai-worker-grasp-consistency-rotation.webp")
>
> #### 4. Correcting CenterPose estimates with depth images
>
> **Estimated tilt of an upright bottle**
>
> - 7.9° at 0.62 m from the camera
> - 35.7° at 0.79 m from the camera
>
> ![Head camera images and point clouds show the estimated box tilting away from the upright bottle by 7.9° at 0.62 m and 35.7° at 0.79 m.](../assets/images/ai-worker-centerpose-camera-cloud.webp)
>
> Using the estimated rotation tilted the gripper even when the bottle was upright. I corrected the bottle position using the depth image and fixed the gripper orientation relative to the robot base axes.
>
> **Horizontal distance from the estimated center to the bottle center before and after correction**
>
> - At 0.62 m, 3.7 cm → 0.5 cm
> - At 0.79 m, 18.3 cm → 2.6 cm
>
> ![Dashed gray boxes show the original estimates. Solid orange boxes stand upright at the depth-corrected positions, with colored axes marking the fixed gripper orientation.](../assets/images/ai-worker-centerpose-corrected.webp)
>
> **A bottle-specific model tested in eight scenes**
>
> I also applied the model trained on bottles to other objects. The estimated axes tilted on bags, and the boxes missed the outlines of the bowl and the bottle lying on its side.
>
> ![Eight pairs of camera images and point clouds show estimated keypoints and 3D boxes for different objects placed at the same spot on the table.](../assets/images/ai-worker-centerpose-objects.webp)

## GR00T training and inference

### Training

I trained the same model separately on each dataset to see how differences in the demonstrated grasp poses affected the learned motion.

| Setting | Value |
| --- | --- |
| Demonstrations | GraspNet 310 episodes / CenterPose 319 episodes |
| Model | NVIDIA GR00T N1.7 |
| Trainable components | Projector + Diffusion Action Head |
| Graphics card | 1 × NVIDIA RTX 5090 |
| Frozen backbone precision | 32-bit floating point (FP32) exceeded GPU memory → bfloat16 (BF16) |
| Optimizer | AdamW → fused AdamW |
| Batch size / learning rate | 8 / 0.0001 |
| Training length | 150,000 steps |

**Training loss by policy (1,000-step averages)**

![Both GR00T N1.7 loss curves decline over 150,000 steps. The vertical axis is logarithmic and each point averages 1,000 steps.](../assets/images/ai-worker-training-loss.webp)

### Inference

Cyclo Intelligence groups the 16 joint commands from each prediction into a chunk. It predicts the next chunk while executing the current one, then joins the two command sequences.

![GR00T predicts 16 joint commands at 15 Hz from the instruction and observations. The control loop aligns, interpolates and blends the commands, then sends them to AI Worker in Isaac Lab at 100 Hz via ROS 2.](../assets/images/ai-worker-inference-setup.webp)

> [!info]- How the controller joins chunks
>
> **Alignment by Euclidean distance (L2)**
> The controller finds the step in the new chunk whose joint values are closest to the previous chunk’s final command. It resumes at the following step.
>
> ![Step 6 of 16 has the smallest Euclidean distance to the previous command. The controller skips through step 6 and resumes at step 7.](../assets/images/ai-worker-chunk-alignment.webp)
>
> **Linear interpolation**
> The controller interpolates between 15 Hz commands about 66.7 ms apart and sends commands to the robot at 100 Hz, once every 10 ms.
>
> ![Green dots at 10 ms intervals trace a linear change from 20° to 30° over 66.7 ms.](../assets/images/ai-worker-chunk-interpolation.webp)
>
> **Linear blending at chunk boundaries**
> For the first 0.2 seconds of each chunk, the controller takes a weighted average of the previous chunk’s final command and the new interpolated commands.
>
> ![The blue output starts at the previous command and converges on the dashed green trajectory over the highlighted 0.2 seconds.](../assets/images/ai-worker-chunk-blending.webp)

## Sim-to-Sim Baseline

### Grasp-and-return success in simulation

- 3 trials at each of the 40 collection positions, for 120 trials per policy
- Policy commands at 15 Hz and robot control at 100 Hz
- Success required grasping the bottle and returning the arm to its initial pose within 30 seconds while holding the bottle.

| Policy trained on | Successful trials |
| --- | ---: |
| GraspNet | 88/120 (73.3%) |
| CenterPose | 95/120 (79.2%) |

![With smoothing off and control at 100 Hz, each cell shows successes out of three trials. GraspNet reached 88/120 and CenterPose 95/120. The robot is at the bottom.](../assets/images/ai-worker-policy-return-grid.webp)

### Wrist jitter and chunk smoothing

The wrist shook as the gripper approached the bottle. The joint commands already changed abruptly before interpolation to 100 Hz, so I applied a Savitzky–Golay filter to each predicted chunk first.

> [!info]- Comparison with and without chunk smoothing
>
> **Failed grasps**
>
> ![Four GraspNet attempts play together at normal speed for seven seconds. Clockwise from the top left are p00 trial 3, p06 trial 1, p22 trial 2 and p07 trial 3.](../assets/videos/ai-worker-grasp-failures-quad.mp4 "../assets/images/ai-worker-grasp-failures-quad.webp")
>
> **Smoothing a single chunk**
>
> I fit a quadratic by least squares to the current wrist command qₜ and four commands on each side, for nine samples in total. I used the fitted value c at the center (k = 0) as the new command.
>
> $$
> \min_{a,b,c}\sum_{k=-4}^{4}(q_{t+k}-ak^2-bk-c)^2
> $$
>
> For the first and last four commands, I evaluated the quadratic fitted to the first or last nine samples, respectively, at each command’s time step.
>
> - Chunk prediction → smoothing → alignment → 100 Hz interpolation → blending across chunks
>
> ![For the same 15 Hz wrist command chunk, the solid blue filtered curve changes more gradually than the dashed red unfiltered curve.](../assets/images/ai-worker-smoothed-chunk-15hz.webp)
>
> **Wrist commands from the same starting position with and without smoothing**
>
> ![The 100 Hz wrist commands from two runs with the same initial scene are aligned at the first command and plotted for about 30 seconds. Dashed red shows smoothing off and solid blue shows smoothing on.](../assets/images/ai-worker-savgol-trial-100hz.webp)
>
> **Motion without smoothing (left) and with smoothing (right)**
>
> ![Two GraspNet trials start from the same scene with 15 Hz policy commands and 100 Hz control. Only the trial on the right uses smoothing.](../assets/videos/ai-worker-savgol-trial.mp4 "../assets/images/ai-worker-savgol-trial-poster.webp")

**Grasp-and-return results with and without smoothing**

| Training data | Smoothing off | Smoothing on | Change in success rate |
| --- | ---: | ---: | ---: |
| GraspNet | 88/120 (73.3%) | 98/120 (81.7%) | +8.3 percentage points |
| CenterPose | 95/120 (79.2%) | 95/120 (79.2%) | 0.0 percentage points |

**Successful trials by position with smoothing enabled**

![At 100 Hz with smoothing enabled, GraspNet achieved 98/120 on the left and CenterPose 95/120 on the right. Each cell shows successes out of three trials, with the robot at the bottom.](../assets/images/ai-worker-savgol-100hz.webp)

## Sim-to-Real

### First physical test

I tested both simulation-trained policies on the physical AI Worker.

| Policy trained on | Grasp success rate |
| --- | ---: |
| GraspNet | 0/10 (0%) |
| CenterPose | 0/10 (0%) |

**Failure observed with both policies**

- Once aligned with the bottle, the gripper repeatedly moved back and forth without getting closer.

![At 2× speed, the physical gripper oscillates beside the green tea bottle without grasping it.](../assets/videos/ai-worker-real-miss.mp4 "../assets/images/ai-worker-real-miss.webp")

### Investigating the visual domain gap

The table edges and grippers appeared in different places in the real and simulated images. I adjusted the simulated camera positions, orientations, fields of view and image saturation to match the physical camera views.

**Physical camera views**

![The wrist and head cameras on the physical robot show the grippers and table edges used as reference points.](../assets/images/ai-worker-camera-real.png)

**Simulated camera views before and after calibration**

![Left wrist, head and right wrist views before calibration (top) and after (bottom). The table fills more of the head camera view and more of each gripper is visible in the wrist views.](../assets/images/ai-worker-camera-comparison.png)

I collected 557 successful grasp demonstrations in the adjusted simulation and used them to retrain the policy.

> [!info]- Analysis and adjustments
>
> #### Camera field of view and pose
>
> I repositioned and rotated the head camera and narrowed its field of view. I rotated both wrist cameras and widened their fields of view while keeping their positions fixed.
>
> | Camera | Horizontal field of view before calibration | Horizontal field of view after calibration |
> | --- | ---: | ---: |
> | Head | 103.5° | 79.2° |
> | Left wrist | 60.4° | 78.8° |
> | Right wrist | 60.4° | 79.4° |
>
> **Fields of view at identical joint angles in the ROS visualization tool (RViz)**
>
> ![In RViz, the orange robot on the right shows the original fields of view and the teal robot on the left shows the adjusted fields of view at the same joint angles.](../assets/images/ai-worker-rviz-frustums.png)
>
> **Position offsets (mm)**
>
> | Camera | X | Y | Z |
> | --- | ---: | ---: | ---: |
> | Head | +7.02 | −2.64 | −11.68 |
>
> **Rotation offsets (°)**
>
> | Camera | Roll | Pitch | Yaw |
> | --- | ---: | ---: | ---: |
> | Head | +0.82 | +9.17 | −0.31 |
> | Left wrist | −0.90 | +0.76 | +3.13 |
> | Right wrist | +2.97 | +0.07 | +3.35 |
>
> **Camera positions and orientations before and after calibration in RViz**
>
> ![Head, left wrist and right wrist camera axes before and after calibration. Only the head camera origin moved.](../assets/images/ai-worker-rviz-axes.png)
>
> #### Lighting and table color
>
> **Median red, green and blue (RGB) values in the tabletop region of the head camera images**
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
> **Mean brightness in fixed head camera regions (0–255)**
>
> | Region | Original (1.0×) | Adjusted (1.6×) |
> | --- | ---: | ---: |
> | Bottle body | 61.8 | 77.6 (+26%) |
> | Table | 128.5 | 128.5 |
>
> **Bottle surface color multiplier of 1.0× (left) and 1.6× (right)**
>
> ![Green tea bottle with the original surface color](../assets/images/ai-worker-brightness-baseline.png)![The label appears brighter with the bottle’s surface color scaled by 1.6](../assets/images/ai-worker-brightness-bottle_160.png)
>
> #### Reproducing the grasp failure
>
> To test whether differences between real and simulated images contributed to the failed grasps, I adjusted the simulated cameras, lighting and colors to match the real images. In the adjusted simulation, I reran the original policy trained on GraspNet demonstrations.
>
> ![The gripper on the right approaches the green tea bottle in the adjusted simulation but fails to lift it.](../assets/videos/ai-worker-old-policy-p04-2x.mp4 "../assets/images/ai-worker-old-policy-p04-2x.webp")
>
> #### Retraining and simulation test
>
> | Item | Test conditions |
> | --- | --- |
> | Model | Same policy retrained for 150,000 steps on 557 successful demonstrations |
> | Comparison | Camera settings before and after calibration |
> | Held constant | Lighting and initial robot pose |
> | Trials | 2 trials at each of the same 40 bottle positions (80 per setting) |
> | Success | Lift the bottle at least 5 mm and hold it there for at least 0.5 s within 30 s |
> | Excluded | Return to the initial pose |
>
> **Test results**
>
> | Camera settings | Grasp success rate |
> | --- | ---: |
> | Before calibration | 17/80 (21.25%) |
> | After calibration | 56/80 (70.0%) |
>
> ![Simulated grasps at 2× speed. The gripper misses the bottle with the original cameras on the left and lifts it with the adjusted cameras on the right.](../assets/videos/ai-worker-camera-calibration-2x.mp4 "../assets/images/ai-worker-camera-calibration-2x.webp")

### Second physical test

On the physical AI Worker, the retrained policy lifted a nearby green tea bottle with its label facing forward in **10 of 16 trials (62.5%)**.

![The robot reaches out and lifts the green tea bottle. A five-column grid shows the remaining 15 attempts, with nine lifts and six misses or knockdowns.](../assets/videos/ai-worker-real-picks.mp4 "../assets/images/ai-worker-real-picks.webp")

## Conclusions and Next Steps

### Failure to return after grasping

In physical tests, the arm sometimes failed to return to its initial pose after grasping the bottle.

### Choosing a grasp model for each object

GraspNet can propose grasps from multiple directions based on an object’s shape. For the upright green tea bottle in simulation, however, CenterPose had a higher demonstration collection success rate at 79.75% (319/400) compared with 77.5% (310/400) for GraspNet.

I designed the collection interface so users can choose between GraspNet and CenterPose on the same screen based on the object type and orientation.

![The recording screen shows three camera views of the green tea bottle, the Record Start button, and the Auto Pick model selector.](../assets/images/ai-worker-auto-pick.png)![The open Candidate model menu in Auto Pick lists GraspNet and CenterPose.](../assets/images/ai-worker-model-selection.png)

### Limits of automated data collection and control

#### How the click location affects the grasp

GraspNet searches for candidates near the clicked point. I plan to keep the bottle fixed and vary only the click location to measure changes in gripper position and orientation.

#### Consistency of demonstrations and continuity of motion

GraspNet selected different poses across attempts at the same bottle position. The policy predicts each new chunk from the current images and robot state. If similar scenes in the training data show different grasps, the wrist may change direction abruptly at chunk boundaries.

To test this hypothesis, I plan to compare a policy trained on similar grasp poses with one trained on a mix of poses. I’ll examine wrist motion where successive chunks meet.

#### Evaluation limited to one type of green tea bottle

I used a single type of green tea bottle for both data collection and evaluation. I plan to vary object type and orientation one at a time and compare grasp-and-return success rates.

#### Collision risk during straight-line approaches

A straight-line motion command (MoveL) can bring the gripper into contact with objects along its path. I plan to add detours where collisions are predicted so the gripper can reach the bottle in cluttered scenes.
