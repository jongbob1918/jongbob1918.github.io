---
slug: ai-worker-auto-recorder
shortName: AI Worker Auto Recorder
category: physical-ai
order: 1
collapsibleSections: true
collapsibleSubsections: false
title: "ROBOTIS AI Worker: Autonomous Data Collection Pipeline"
description: 모방학습이나 VLA에 필요한 텔레오퍼레이션 데이터를 자동으로 수집하도록 딥러닝 파지 추정 모델과 규칙 기반 모션 플래닝을 결합해, ROBOTIS AI Worker가 스스로 물체를 집고 성공 데이터를 저장하는 자율 데이터 수집 파이프라인을 구축했습니다.
period: 2026.09–11
team: 개인 프로젝트
role: ""
skills:
  - ROS 2
  - Isaac Sim
  - GraspNet
  - CenterPose
  - GR00T
  - VLA
  - AI Worker
card:
  image: assets/images/ai-worker-card-thumbnail.webp
  video: assets/videos/ai-worker-card.mp4
  imageAlt: Autonomous Data Collection Pipeline 제목 화면 뒤로, 웹 화면에서 대상 병을 클릭해 Auto Pick이 시작되고 Isaac Lab에서 AI Worker가 여러 위치의 병을 차례로 집으러 가는 8배속 수집 장면
  imageFit: cover
overview: |-
  최근 피지컬 AI 분야에서는 VLA 모델과 모방학습을 통해 정교한 로봇 제어가 가능해졌습니다. 하지만 고품질 학습 데이터를 수동 텔레오퍼레이션으로 확보하는 데 막대한 비용과 시간이 소모됩니다.

  로보티즈 오픈소스에 파지 자세 추정과 규칙 기반 모션 플래닝을 결합했습니다. ROBOTIS AI Worker가 시뮬레이션에서 병을 집고 성공한 시연만 저장하도록 자동화했습니다.

  약 6시간 동안 800회 시도해 성공 시연 629개(녹화 2.98시간, 성공률 78.6%)를 확보했습니다. 이후 시뮬레이션에서 자동 수집한 데이터만으로 학습한 모델은 **실물 로봇에서 16회 중 10회(62.5%)** 집어 올렸습니다.

demo:
  type: video
  src: ../assets/videos/ai-worker-auto-record-hero.mp4
  poster: ../assets/images/ai-worker-auto-record-hero-poster.webp
  autoplay: true
  alt: 자동 수집 화면에서 AI Worker가 Isaac Lab의 병을 집고 RViz에 파지 후보가 표시된다(2배속). 이어 실물 로봇이 서로 다른 세 위치에서 녹차병을 집어 올리는 장면을 나란히 보여준다(4배속).
---

## Pipeline
ROBOTIS 오픈소스 위에 대상 선택부터 녹화 저장까지 이어지는 자동 수집 파이프라인을 추가했습니다.
사용자가 화면에서 원하는 물체를 클릭하면 파이프라인이 파지 자세와 이동 경로를 계산하고, 기존 Cyclo Control에 목표 자세를 전달합니다.
로봇이 물체를 집는 동안 카메라 영상과 로봇의 상태·동작을 기록하고, 파지에 성공한 시연만 저장합니다.

![위쪽 파란 영역은 직접 구현한 4단계다. 웹 화면 캡처에서 병을 클릭하는 대상 선택, 점군 위 그리퍼로 표시한 파지 자세 결정, 경로 선으로 표시한 파지 동작 생성, 녹화 표시가 붙은 문서로 표시한 데이터 기록·저장이 이어진다. 아래 회색 영역은 ROBOTIS 기존 Cyclo Control·AI Worker·Cyclo Intelligence다. 파지 동작 생성이 Cyclo Control에 목표 자세를, 데이터 기록·저장이 Cyclo Intelligence에 녹화 시작·종료를 명령하며, 기존 입력이던 텔레오퍼레이션은 흐린 점선으로 표시했다](../assets/images/ai-worker-auto-record-pipeline.webp)

> [!info]- ROS 2 노드·토픽 상세 구조
>
> ![웹 화면 클릭이 cyclo_intelligence의 auto_recorder_node로 전달되고, grasp_server의 GraspNet 추론 결과로 ai_worker 컨트롤러가 8단계 파지 동작을 실행하며 cyclo_data가 센서·명령을 기록하는 상세 구조](../assets/images/ai-worker-auto-record-architecture.webp)

### Data collection
Task : pick up greentea on the table
- Isaac Lab 환경에서 파지 모델별 40개 위치 × 10회, 총 400회씩 수집 시도 


<video controls autoplay muted loop playsinline preload="metadata" aria-label="8배속 연속 자동 수집. Isaac Lab 정면 시점에서 AI Worker가 테이블 위 여러 위치에 놓인 병을 차례로 집어 드는 시도를 반복한다"><source src="../assets/videos/ai-worker-auto-recorder-8x.mp4" type="video/mp4"></video>

**모델별 수집 결과**

| 파지 모델      |        성공 시연 / 시도 |
| ---------- | ----------------: |
| GraspNet   |         310 / 400 |
| CenterPose |         319 / 400 |



> [!info]- Data Quality: GraspNet vs CenterPose
>
> #### 1. 파지 자세를 구하는 두 가지 방식
>
> **GraspNet (GSNet)**
> 3차원 점군에서 그리퍼의 위치와 방향을 포함한 6자유도 파지 자세 예측
> (그림 출처: GraspNet-1Billion 논문, Fang et al., CVPR 2020)
>
> ![GraspNet 구조도. 왼쪽 N×3 점군 입력이 Point Encoder·Decoder를 거쳐 M개 샘플 특징이 되고, ApproachNet이 물체 여부와 접근 방향 점수를 낸다. Group and Align으로 묶은 K개 원통 영역을 OperationNet과 ToleranceNet이 처리해 그리퍼 회전·폭·깊이와 허용 범위를 예측하고, Filtering 뒤 오른쪽 점군 위에 K′개 그리퍼 자세가 출력된다](../assets/images/ai-worker-graspnet-architecture.webp)
>
> **CenterPose**
> 컬러 영상 한 장에서 물체의 3차원 경계 상자와 자세 추정
> (그림 출처: NVIDIA Isaac ROS CenterPose 문서)
>
> ![CenterPose 출력 예시 두 장. 왼쪽 시리얼 상자와 오른쪽 손에 든 병 위에 빨간 3D 박스와 빨강·초록·파랑 자세 축이 겹쳐 그려져, RGB 영상 한 장에서 물체의 3D 박스와 자세를 추정함을 보여준다](../assets/images/ai-worker-centerpose-output.webp)
>
> #### 2. 수집 데이터 분석
>
> ![위에서 내려다본 테이블 사진 위에 40개 위치별 성공 횟수를 5줄 × 8열 칸으로 겹친 두 개의 히트맵. 사진 아래쪽이 로봇이고, 칸은 테이블 가운데 앞쪽에 모여 있다. GraspNet 310/400은 로봇에서 가장 먼 줄 X=0.295m에서 양 끝 위치만 6·3·9회 성공하고 X=0.340m 줄 가운데가 0\~6회다. CenterPose 319/400은 가장 먼 줄에서 왼쪽 끝 한 위치만 9회 성공하고 X=0.340m 줄은 한 위치를 빼고 모두 10회다. 로봇에 가까운 X=0.385m 이후 줄은 두 방식 모두 거의 10회다](../assets/images/ai-worker-grasp-success-grid.webp)
>
> 전체 실패 171건 중 169건은 목표 자세에 맞는 팔 관절 각도를 구하는 역기구학(Inverse Kinematics) 단계에서 발생했습니다.
>
> **파지 방식에 따라 결과가 달라진 위치**
>
> - 1번부터 4번까지는 CenterPose만 10회 모두 성공
> - 5번부터 7번까지는 GraspNet만 파지 성공
>
> 일부 위치에서는 CenterPose에 적용한 수평 자세로 관절 각도를 구할 수 없었습니다. GraspNet이 제안한 아래로 기울어진 자세로는 같은 위치에서도 파지할 수 있었습니다.
>
> ![히트맵 1\~7 위치를 한 행씩, 1\~4는 왼쪽 묶음·5\~7은 오른쪽 묶음에 배치하고, 각 묶음을 CenterPose와 GraspNet으로 나누고 각각 그리퍼 뒤(로봇 쪽) 정면 45°와 사선의 두 시점으로 본 파지 자세. 병 원통에 그리퍼를 두꺼운 선으로, 다가오는 방향을 가는 선으로 그렸다. CenterPose의 수평 자세는 1\~4에서 초록, 5\~7에서 빨강이다. GraspNet은 3을 빼고 아래로 기운 자세만 초록이고 나머지 두 자세는 빨강이며, 3은 세 자세 모두 빨강이다](../assets/images/ai-worker-grasp-direction-reach.webp)
>
> #### 3. GraspNet의 파지 자세 편차
>
> 클릭 지점에서 10 cm 이내에 있는 후보 중 로봇 정면과의 각도 차이와 클릭 지점까지의 거리가 클수록 점수를 낮췄습니다.
>
> 같은 위치에서도 파지 자세가 달라졌습니다. GraspNet은 입력 점군을 무작위로 뽑으며, 이번 수집에서는 매번 다른 시드를 사용했습니다.
>
> **위치별 파지 자세 편차**
>
> ![5×8 병 배치의 위치·방향 편차를 두 모델에 동일한 색상 범위로 표시한다. 회색은 성공 2회 미만이며, A는 방향 편차가 중앙값에 가장 가까운 p30, B는 최대인 p38이다](../assets/images/ai-worker-grasp-consistency.webp)
>
> **두 위치의 파지 자세 10회 비교 (주황색 CenterPose, 파란색 GraspNet)**
>
> ![A와 B 위치에서 두 모델이 성공한 10회의 파지 목표 자세. 네 장면의 시점이 함께 360도 회전하며, 목표 자세는 고정되어 있다. 주황은 CenterPose, 파랑은 GraspNet이고 병은 크기 비교용 도형이다](../assets/videos/ai-worker-grasp-consistency-rotation.mp4 "../assets/images/ai-worker-grasp-consistency-rotation.webp")
>
> #### 4. CenterPose의 자세 추정과 깊이 보정
>
> **세워 둔 병의 추정 기울기**
>
> - 카메라와의 거리 0.62 m에서 7.9°
> - 카메라와의 거리 0.79 m에서 35.7°
>
> ![두 위치를 한 행씩, 왼쪽 머리 카메라 영상과 오른쪽 컬러 포인트클라우드에 CenterPose 추정 박스와 자세 축을 겹쳤다. 가운데 앞 줄(카메라 0.62m)은 영상에서 박스가 병에 맞고 기울기 7.9°이며, 포인트클라우드에서는 박스가 병보다 조금 위에 떠 있다. 가장 먼 줄 끝(0.79m)은 영상에서 박스가 35.7° 기울었고, 포인트클라우드에서는 박스가 병에서 크게 떨어진 공중에 떠 있다](../assets/images/ai-worker-centerpose-camera-cloud.webp)
>
> 추정한 회전을 그대로 적용하면 세워 둔 병에도 그리퍼가 기울어졌습니다. 병의 위치는 깊이 영상으로 보정하고, 그리퍼 방향은 로봇 베이스 축에 맞춰 고정했습니다.
>
> **보정 전후 병 중심과의 수평 거리**
>
> - 0.62 m 위치에서 3.7 cm → 0.5 cm
> - 0.79 m 위치에서 18.3 cm → 2.6 cm
>
> ![위 그림과 같은 두 위치에 보정 전 PnP 박스를 회색 점선, 보정 후 박스를 주황 실선으로 겹쳤다. 보정 후 박스는 depth로 다시 잡은 위치에 로봇 베이스 축에 맞춰 똑바로 서 있고, 빨강·초록·파랑 축은 고정 그리퍼 자세다. 포인트클라우드에서 공중에 떠 기울어 있던 회색 박스와 달리 주황 박스는 테이블 위 병 표면 바로 뒤에 선다. 병 중심과의 수평 거리는 가운데 앞 줄에서 3.7cm에서 0.5cm로, 가장 먼 줄 끝에서 18.3cm에서 2.6cm로 줄었다](../assets/images/ai-worker-centerpose-corrected.webp)
>
> **병 전용 모델을 적용한 8개 장면 비교**
>
> 병으로 학습한 모델을 다른 물체에도 적용했습니다. 봉지에서는 자세 축이 기울었고, 그릇과 누운 병에서는 추정한 경계 상자가 물체를 벗어났습니다.
>
> ![같은 테이블 자리에 물체만 바꾼 여덟 장면을 네 장씩 두 묶음으로 배치했다. 묶음마다 위 줄은 머리 카메라 확대 화면에 CenterPose 키포인트 박스를, 아래 줄은 같은 키포인트를 물체별 실제 크기로 PnP한 위치·회전 그대로의 3D 박스를 포인트클라우드 위에 겹쳤다. 빨강·초록·파랑 선은 추정 자세의 x축·세로축·z축이다. 서 있는 녹차병 0.84·7°, 커피캔 0.88·3°, 머그컵 0.74·7°는 박스가 물체와 같은 방향으로 서 있다. 땅콩 봉지 0.37·25°, 군밤 봉지 0.44·21°는 박스가 기울고, 젤리 봉지는 0.23·26°로 임계값 미만이다. 흰 그릇 0.62·66°는 박스가 그릇 위 공중에 기울어 뜨고, 누운 녹차병 0.01·83°의 점선 박스는 테이블 아래로 들어가 있다](../assets/images/ai-worker-centerpose-objects.webp)
>
## GR00T 학습과 추론

### 파지 모델별 시연으로 학습한 두 정책

시연 수집 때 나타난 자세 차이가 학습 후 파지 동작에 어떤 영향을 주는지 비교하기 위해, 두 데이터셋으로 같은 모델을 각각 학습했습니다.

| 항목          | 학습 설정                                     |
| ----------- | ----------------------------------------- |
| 데이터셋        | GraspNet 310 episodes / CenterPose 319 episodes |
| 모델          | NVIDIA GR00T N1.7                         |
| 학습 대상       | Projector + Diffusion Action Head         |
| 그래픽 카드      | NVIDIA RTX 5090 × 1                       |
| 고정 백본 정밀도 | FP32 (GPU 메모리 부족) → BF16 |
| 옵티마이저 | AdamW → fused AdamW |
| 배치 크기 / 학습률 | 8 / 0.0001                                |
| 학습 횟수       | 150,000 steps                             |

**모델별 학습 손실 (1,000스텝 평균)**

![GraspNet 시연 310개와 CenterPose 시연 319개로 학습한 GR00T N1.7의 손실 곡선. 150,000스텝까지 두 정책의 손실이 감소하며, 세로축은 로그 스케일이고 각 점은 1,000스텝 구간 평균이다](../assets/images/ai-worker-training-loss.webp)

### Inference

기존 Cyclo Intelligence는 모델이 한 번에 예측한 관절 명령 16개를 한 묶음(청크)으로 처리합니다. 이전 청크를 실행하는 동안 다음 청크를 예측하고, 두 청크의 명령을 연결합니다.

![GR00T 추론 흐름. GR00T N1.7(VLA)이 작업 지시와 관측값을 받아 15 Hz 간격의 관절 명령 16개를 한 청크로 예측한다. 파란 점선의 제어 루프가 L2 정렬로 접합 지점을 찾고, 100 Hz로 선형 보간한 뒤, 첫 0.2초를 선형 블렌딩한다. 결과 관절 명령은 100 Hz로 ROS 2를 거쳐 Isaac Lab의 AI Worker에 전달된다](../assets/images/ai-worker-inference-setup.webp)

> [!info]- 상세 작동방식
>
> **L2 정렬**
> 새 청크를 처음부터 쓰지 않고, 이전 청크의 마지막 명령과 관절값이 가장 가까운 스텝을 찾아 그다음부터 연결합니다.
>
> ![시간순 명령 16개 중 이전 마지막 명령과 L2 거리가 가장 작은 6번을 찾고, 앞부분을 건너뛴 뒤 7번부터 연결하는 두 장면](../assets/images/ai-worker-chunk-alignment.webp)
>
> **선형 보간**
> 15 Hz 명령 사이(약 66.7 ms)를 선형 보간해, 로봇에 100 Hz(10 ms 간격)로 보냅니다.
>
> ![15 Hz 선형 보간 설명용 예시. 66.7 ms 동안 20도에서 30도로 변하는 두 명령 사이에 10 ms 간격의 값을 초록 점으로 채운다](../assets/images/ai-worker-chunk-interpolation.webp)
>
> **청크 경계의 선형 블렌딩**
> 청크가 바뀔 때마다 처음 0.2초 동안 이전 마지막 명령과 보간한 새 명령을 가중 평균합니다.
>
> ![설명용 관절 명령 시간 그래프. 이전 청크의 마지막 값에서 파란 출력선이 출발해 초록 점선의 새 명령으로 합류하며, 청크 경계 뒤 0.2초가 강조되어 있다](../assets/images/ai-worker-chunk-blending.webp)

## Sim-to-Sim Baseline

### 시뮬레이션 파지·복귀 성공률

- 수집 위치 40곳 × 3회, 모델별 120회
- 정책 명령 15 Hz, 로봇 제어 100 Hz
- 30초 안에 병을 잡고 유지한 채 팔을 초기 자세로 복귀하면 성공

| 모델         | 결과             |
| ---------- | -------------- |
| GraspNet   | 88/120 (73.3%) |
| CenterPose | 95/120 (79.2%) |

![같은 테이블 배경 위 GraspNet과 CenterPose 정책의 위치별 파지·복귀 성공 횟수. 평활화 OFF·100 Hz에서 40개 위치를 각각 3회 평가했으며 GraspNet은 88/120, CenterPose는 95/120이다. 로봇은 그림 아래에 있고 먼 줄의 성공 횟수는 각각 7/24와 8/24이다](../assets/images/ai-worker-policy-return-grid.webp)

### 파지 시 떨림과 청크 평활화

모델 시연으로 학습한 정책에서 병에 접근할 때 손목이 떨리는 현상이 나타났습니다. 100 Hz로 보간하기 전부터 관절 명령이 급격히 바뀌는 구간이 있어, 각 청크에 Savitzky–Golay 필터를 먼저 적용했습니다.

> [!info]- 파지 실패 영상과 평활화 전후 관절 명령
>
> **파지실패 영상**
>
> ![GraspNet 재평가 실패 영상 네 개의 접근과 파지 시도 구간을 정상 속도로 동시에 보여주는 7초 영상. 왼쪽 위부터 p00 3회차, p06 1회차, p07 3회차, p22 2회차](../assets/videos/ai-worker-grasp-failures-quad.mp4 "../assets/images/ai-worker-grasp-failures-quad.webp")
>
> **같은 청크에 평활화 적용**
>
> 손목 관절 명령 qₜ와 앞뒤 4개씩, 총 9개 값에 제곱오차가 가장 작은 2차식을 맞췄습니다. 중심(k = 0)에서의 값 c를 새 명령으로 사용했습니다.
>
> $$
> \min_{a,b,c}\sum_{k=-4}^{4}(q_{t+k}-ak^2-bk-c)^2
> $$
>
> 청크의 첫 4개와 끝 4개는 각각 처음 9개와 마지막 9개로 구한 2차식에서 해당 시점의 값을 썼습니다.
>
> - 청크 예측 → 평활화 → 정렬 → 100 Hz 보간 → 청크 간 블렌딩
>
> ![같은 15 Hz 손목 관절 청크에서 평활화 OFF(빨간 점선)와 ON(파란 실선)을 비교했다. 평활화 후 스텝별 변화가 완만해진다](../assets/images/ai-worker-smoothed-chunk-15hz.webp)
>
> **같은 시작 위치에서 평활화 전후 손목 명령 비교**
>
> ![같은 초기 장면에서 각각 실행한 평활화 OFF(빨간 점선)와 ON(파란 실선)의 100 Hz 손목 관절 명령. 첫 명령 시점을 기준으로 약 30초 동안의 명령을 비교한다](../assets/images/ai-worker-savgol-trial-100hz.webp)
>
> **평활화 적용 전(왼쪽)과 적용 후(오른쪽) 동작 비교**
>
> ![같은 초기 장면에서 실행한 GraspNet 정책의 시뮬레이션 비교. 왼쪽은 평활화 OFF, 오른쪽은 ON이며 정책 15 Hz·제어 100 Hz 조건으로 각각 한 번 실행했다](../assets/videos/ai-worker-savgol-trial.mp4 "../assets/images/ai-worker-savgol-trial-poster.webp")

**위치별 평활화 전후 성공횟수**

| 학습 데이터     |        평활화 OFF |         평활화 ON | 성공률 차이 |
| ---------- | -------------: | -------------: | -----: |
| GraspNet   | 88/120 (73.3%) | 98/120 (81.7%) | +8.3%p |
| CenterPose | 95/120 (79.2%) | 95/120 (79.2%) |  0.0%p |

**평활화 적용 위치별 성공 횟수**

![100 Hz·청크 평활화 ON에서 위치별 파지·복귀 성공 횟수. 왼쪽 GraspNet은 98/120, 오른쪽 CenterPose는 95/120이다. 각 칸은 3회 중 성공 횟수이고 로봇은 아래쪽에 있다](../assets/images/ai-worker-savgol-100hz.webp)

## Sim-to-Real

### 1차 테스트

시뮬레이션에서 학습한 두 모델을 실물 AI Worker에 적용해 파지 성능을 평가했습니다.

| 모델 | 파지 성공률 |
| --- | ---: |
| GraspNet | 0/10 (0%) |
| CenterPose | 0/10 (0%) |

**공통 실패 현상**

- 그리퍼와 병이 일직선으로 정렬된 뒤 병에 더 가까이 다가가지 못하고 제자리에서 전후 움직임 반복

**실물 테스트 영상 (2배속)**

![실물 AI Worker의 그리퍼가 녹차병 옆에서 짧은 거리를 반복해 오가며 병을 잡지 못하는 모습 (2배속)](../assets/videos/ai-worker-real-miss.mp4 "../assets/images/ai-worker-real-miss.webp")

### Visual Domain Gap

실물과 시뮬레이션에서 테이블 모서리와 그리퍼가 보이는 위치가 달랐습니다. 실물 영상에 맞춰 시뮬레이션 카메라의 위치·방향·화각을 조정했습니다.

**실물 카메라**

![실물 로봇의 양쪽 손목과 머리 카메라에 보이는 그리퍼와 테이블 모서리](../assets/images/ai-worker-camera-real.png)

**시뮬레이션 카메라 보정 전후**

![위는 보정 전, 아래는 보정 후의 왼손목·머리·오른손목 영상이다. 보정 후 머리 영상에서 테이블이 더 크게 보이고 양쪽 손목 영상에서 그리퍼가 더 많이 보인다.](../assets/images/ai-worker-camera-comparison.png)

보정한 환경에서 파지 시연을 다시 수집하고, 성공 시연 557개로 모델을 재학습했습니다.

> [!info]- 상세 분석 및 개선 과정
>
> #### 카메라 화각과 자세 보정
>
> 머리 카메라는 위치와 방향을 바꾸고 화각을 좁혔습니다. 양쪽 손목 카메라는 위치를 유지한 채 방향을 바꾸고 화각을 넓혔습니다.
>
> | 카메라 | 가로 화각 | 이동 거리 | 회전각 |
> | --- | ---: | ---: | ---: |
> | 머리 | 103.5° → 79.2° | 13.88 mm | 9.22° |
> | 왼쪽 손목 | 60.4° → 78.8° | 0 mm | 3.36° |
> | 오른쪽 손목 | 60.4° → 79.4° | 0 mm | 4.48° |
>
> **로봇 시각화 도구(RViz)에서 같은 관절 자세로 비교한 시야**
>
> ![RViz에서 오른쪽 주황색 로봇의 기존 시야와 왼쪽 청록색 로봇의 조정 후 시야를 원본 센서 기준으로 비교한 화면](../assets/images/ai-worker-rviz-frustums.png)
>
> **축별 보정량**
>
> <table class="camera-offsets">
> <thead>
> <tr><th rowspan="2" scope="col">카메라</th><th colspan="3" scope="colgroup">위치 변화 (mm)</th><th colspan="3" scope="colgroup">회전량 (°)</th></tr>
> <tr><th scope="col">X</th><th scope="col">Y</th><th scope="col">Z</th><th scope="col">X</th><th scope="col">Y</th><th scope="col">Z</th></tr>
> </thead>
> <tbody>
> <tr><th scope="row">머리</th><td>+7.02</td><td>−2.64</td><td>−11.68</td><td>+0.82</td><td>+9.17</td><td>−0.31</td></tr>
> <tr><th scope="row">왼쪽 손목</th><td>0</td><td>0</td><td>0</td><td>−0.90</td><td>+0.76</td><td>+3.13</td></tr>
> <tr><th scope="row">오른쪽 손목</th><td>0</td><td>0</td><td>0</td><td>+2.97</td><td>+0.07</td><td>+3.35</td></tr>
> </tbody>
> </table>
>
> **RViz에서 비교한 카메라 위치와 방향**
>
> ![왼쪽부터 머리, 왼쪽 손목, 오른쪽 손목 카메라의 보정 전후 좌표축. 머리만 원점이 이동했고 양쪽 손목은 같은 원점에서 방향이 달라졌다.](../assets/images/ai-worker-rviz-axes.png)
>
> #### 조명과 테이블 색상 보정
>
> 시뮬레이션의 테이블이 실물보다 붉게 보였습니다. 조명과 화면의 색 균형, 테이블 재질을 조정한 뒤 머리 카메라 영상에서 테이블 일부 영역의 빨강·초록·파랑(RGB) 중앙값을 비교했습니다.
>
> | 테이블 영역 | R | G | B |
> | --- | ---: | ---: | ---: |
> | 실물 | 170 | 157 | 108 |
> | 시뮬레이션 보정 전 | 166 | 113 | 81 |
> | 시뮬레이션 보정 후 | 174 | 161 | 113 |
>
> <span class="table-view"><strong>실물</strong><span>![머리 카메라에 보이는 황갈색 실물 테이블](../assets/images/ai-worker-table-color.png)</span></span><span class="table-view"><strong>보정 전</strong><span>![붉은 기가 강한 시뮬레이션 테이블](../assets/images/ai-worker-table-color.png)</span></span><span class="table-view"><strong>보정 후</strong><span>![실물에 가까운 황갈색으로 바뀐 시뮬레이션 테이블](../assets/images/ai-worker-table-color.png)</span></span>
>
> #### 병 밝기 조정
>
> 전체 채도를 높이자 테이블 색도 진해졌습니다. 별도 실험에서 채도를 1.0배로 두고 돔 조명과 배경색을 조정한 뒤, 병 표면의 색상값만 바꿨습니다.
>
> **머리 카메라 영상의 동일 영역에서 측정한 평균 밝기(0~255)**
>
> | 측정 영역 | 기존 1.0배 | 조정 후 1.6배 |
> | --- | ---: | ---: |
> | 병 몸통 | 61.8 | 77.6 (+26%) |
> | 테이블 | 128.5 | 128.5 |
>
> **병 표면 색상값 비교 (왼쪽 1.0배, 오른쪽 1.6배)**
>
> ![기본 색상값을 적용한 녹차병](../assets/images/ai-worker-brightness-baseline.png)![병 표면 색상값만 1.6배로 높여 라벨이 밝아진 녹차병](../assets/images/ai-worker-brightness-bottle_160.png)
>
> #### 데이터 재수집과 이미지 증강
>
> 카메라 보정 후 병 라벨을 정면으로 고정하고 CenterPose로 파지 시연을 다시 수집했습니다. 머리와 양쪽 손목 카메라 영상, 로봇 상태와 동작을 초당 15회 기록했습니다.
>
> | 수집 조건 | 성공 시연 |
> | --- | ---: |
> | 조명 4가지 | 348개 |
> | 로봇 초기 위치·방향 6가지 | 166개 |
> | 병 표면의 색상값 1.6배 | 43개 |
> | **합계** | **557개** |
>
> 기록한 로봇 상태와 동작은 그대로 두고, 학습 중에 입력 영상을 자르는 위치와 채도를 무작위로 바꿨습니다.
>
> **학습 시 이미지 증강 설정**
>
> - 각 영상에 여백을 넣어 정사각형으로 만들고 256×256으로 축소
> - 95% 영역을 무작위로 잘라 다시 256×256으로 조정
> - [색상 증강(ColorJitter)](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.ColorJitter.html)의 채도 설정값을 0.5로 두고 채도 배율을 0.5배에서 1.5배 사이로 변경
>
> 실제 추론 시에는 영상 중앙을 자르고 색상 증강은 적용하지 않았습니다.
>
> #### 시뮬레이션 검증
>
> 15만 스텝 재학습한 모델로 조명과 로봇 초기 자세를 고정하고 카메라 설정만 바꿨습니다. 각 설정에서 같은 40개 위치를 2회씩 평가했습니다.
>
> ![같은 40개 위치에서 카메라 설정만 보정 전후로 바꿔 동일한 모델로 병을 들어 올리는지 비교한 실험 구성](../assets/images/ai-worker-camera-test.svg)
>
> 30초 안에 병을 5 mm 이상 들어 올려 0.5초 이상 유지하면 성공으로 집계했습니다. 팔의 초기 자세 복귀는 평가하지 않았습니다.
>
> | 카메라 설정 | 들어 올리기 성공률 |
> | --- | ---: |
> | 보정 전 | 17/80 (21.25%) |
> | 보정 후 | 56/80 (70.0%) |
>
> 비교 영상은 p21 위치의 첫 시도입니다. 병의 최대 상승 높이는 보정 전 0 mm, 보정 후 50.1 mm였습니다.
>
> #### 카메라 보정 전(왼쪽)과 보정 후(오른쪽) 파지 비교 (2배속)
>
> ![시뮬레이션 파지 비교 영상(2배속). 왼쪽은 카메라 보정 전 그리퍼가 병 옆에서 움직이고, 오른쪽은 보정 후 병을 집어 올린다.](../assets/videos/ai-worker-camera-ab.mp4 "../assets/images/ai-worker-camera-ab.webp")

### 2차 테스트

재학습한 모델을 실물 AI Worker에 적용한 결과, 근거리에서 라벨이 정면을 향한 녹차병을 **16회 중 10회(62.5%)** 집어 올렸습니다.

![AI Worker가 초기 자세에서 팔을 뻗어 녹차병을 집어 올린 뒤 나머지 시도 15개가 5열 3행으로 나온다. 분할 화면에서 9회는 병을 들어 올리고 6회는 놓치거나 넘어뜨린다.](../assets/videos/ai-worker-real-picks.mp4 "../assets/images/ai-worker-real-picks.webp")

## Conclusions and Next Steps

### 파지 후 초기 자세 복귀 실패
실물 테스트에서 병을 잡은 뒤 팔이 초기 자세로 종종 돌아오지 못하는 경우가 있었습니다. 

### 자동 수집과 제어의 한계

#### 클릭 위치에 따른 파지 자세 변화

GraspNet은 클릭한 지점 주변에서 파지 후보를 찾습니다. 병을 고정한 채 클릭 위치만 바꿔 그리퍼의 위치와 방향이 얼마나 달라지는지 확인할 계획입니다.

#### 시연의 일관성과 동작의 연속성

병을 같은 위치에 놓아도 GraspNet은 시도마다 다른 파지 자세를 선택했습니다. 모델은 현재 영상과 로봇 상태를 바탕으로 다음 청크를 예측합니다. 비슷한 장면에서 서로 다른 파지 자세를 학습하면 청크가 바뀔 때 손목의 이동 방향도 갑자기 달라질 수 있습니다.

이 가설을 확인하기 위해 비슷한 파지 자세로만 학습한 모델과 여러 자세를 섞어 학습한 모델을 비교하려 합니다. 두 모델에서 청크가 이어지는 지점의 손목 움직임을 살펴볼 계획입니다.

#### 녹차병 한 종류에 한정된 평가

시연 수집과 평가는 녹차병 한 종류로만 진행했습니다. 다음에는 물체 종류와 놓인 자세를 한 번에 하나씩 바꿔 파지·복귀 성공률을 비교할 계획입니다.

#### 직선 접근 시 주변 물체와의 충돌 위험

직선 이동 명령(MoveL)으로 병에 접근하면 그리퍼가 경로에 있는 물체와 부딪힐 수 있습니다. 물체가 밀집한 환경에서도 병에 접근할 수 있도록 충돌이 예상되는 구간에 우회 경로를 추가하려 합니다.

#### 평활화 창 크기에 따른 성공률과 관절 명령의 변화

평활화는 관절 명령 9개를 한 구간으로 묶는 조건에서만 평가했습니다. 창 크기를 5개와 7개로 줄여 같은 조건에서 파지·복귀 성공률을 비교할 계획입니다. 관절 명령이 얼마나 급격히 변하는지는 가속도의 시간 변화율(jerk)로 비교하려 합니다.
