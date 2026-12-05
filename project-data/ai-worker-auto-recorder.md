---
slug: ai-worker-auto-recorder
shortName: AI Worker Auto Recorder
category: physical-ai
order: 1
collapsibleSections: true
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
overview: 최근 피지컬 AI 분야에서는 VLA 모델과 모방학습을 통해 정교한 로봇 제어가 가능해졌습니다. 하지만 고품질 학습 데이터를 수동 텔레오퍼레이션으로 확보하는 데 막대한 비용과 시간이 소모됩니다. 이 병목을 해결하기 위해, 기존 로보티즈 오픈소스 기반에 파지 추정 모델과 규칙 기반 모션 플래닝을 결합해 ROBOTIS AI Worker가 스스로 물체를 파지하고 성공한 에피소드만 선별·저장하는 자율 데이터 수집 파이프라인을 추가 구축했습니다. 약 6시간 동안 800회 시도를 수행해 629개의 성공 데모(순수 녹화 2.98시간 분량, 성공률 78.6%)를 확보했습니다. 해당 데이터만으로 학습한 VLA 정책은 40개 위치에 대한 자체 시뮬레이션 평가에서 62.5%(75/120회)의 파지 성공률을 달성했습니다.
demo:
  type: video
  src: ../assets/videos/ai-worker-auto-record-hero.mp4
  poster: ../assets/images/ai-worker-auto-record-hero-poster.webp
  autoplay: true
  alt: 2배속 자동 녹화 시연. 왼쪽 웹 화면에서 Auto Pick이 동작하는 동안 오른쪽 위 Isaac Lab에서 AI Worker가 병을 집어 들고, 오른쪽 아래 RViz에 병 점군과 GraspNet 파지 후보가 표시된다
---

## Pipeline
---

ROBOTIS 오픈소스 위에 대상 선택부터 녹화 저장까지 이어지는 자동 수집 파이프라인을 추가했습니다. 

![위쪽 파란 영역은 직접 구현한 4단계다. 웹 화면 캡처에서 병을 클릭하는 대상 선택, 점군 위 그리퍼로 표시한 파지 자세 결정, 경로 선으로 표시한 파지 동작 생성, 녹화 표시가 붙은 문서로 표시한 데이터 기록·저장이 이어진다. 아래 회색 영역은 ROBOTIS 기존 Cyclo Control·AI Worker·Cyclo Intelligence다. 파지 동작 생성이 Cyclo Control에 목표 자세를, 데이터 기록·저장이 Cyclo Intelligence에 녹화 시작·종료를 명령하며, 기존 입력이던 텔레오퍼레이션은 흐린 점선으로 표시했다](../assets/images/ai-worker-auto-record-pipeline.webp)

<details>
<summary>ROS 2 노드·토픽 상세 구조</summary>
<img src="../assets/images/ai-worker-auto-record-architecture.webp" alt="웹 화면 클릭이 cyclo_intelligence의 auto_recorder_node로 전달되고, grasp_server의 GraspNet 추론 결과로 ai_worker 컨트롤러가 8단계 파지 동작을 실행하며 cyclo_data가 센서·명령을 기록하는 상세 구조" loading="lazy">
</details>



### Data Collection

#### Task : Pick up the plastic bottle
**environment** : Isaac lab에서 플라스틱병은 아래 배치로 10회씩 반복하여 총 400회 수집 


<video controls autoplay muted loop playsinline preload="metadata" aria-label="8배속 연속 자동 수집. Isaac Lab 정면 시점에서 AI Worker가 테이블 위 여러 위치에 놓인 병을 차례로 집어 드는 시도를 반복한다"><source src="../assets/videos/ai-worker-auto-recorder-8x.mp4" type="video/mp4"></video>


![Isaac Lab에서 5줄 × 8열 격자로 놓은 병 40개를 위에서 내려다본 장면. 위치를 보여주려고 한꺼번에 놓았고, 평가는 한 번에 병 1개로 진행했다](../assets/images/ai-worker-fixed40-locations.webp)

#### Data Quality: GraspNet vs CenterPose
#### 1. 비교모델

**GraspNet (GSNet)**
3D point cloud 입력으로부터 물체를 안정적으로 집기 위한 최적의 6자유도 그리퍼 자세를 예측하는 딥러닝 파지 추정 모델
(그림 출처: GraspNet-1Billion 논문, Fang et al., CVPR 2020)

![GraspNet 구조도. 왼쪽 N×3 점군 입력이 Point Encoder·Decoder를 거쳐 M개 샘플 특징이 되고, ApproachNet이 물체 여부와 접근 방향 점수를 낸다. Group and Align으로 묶은 K개 원통 영역을 OperationNet과 ToleranceNet이 처리해 그리퍼 회전·폭·깊이와 허용 범위를 예측하고, Filtering 뒤 오른쪽 점군 위에 K′개 그리퍼 자세가 출력된다](../assets/images/ai-worker-graspnet-architecture.webp)

**CenterPose**
rgb이미지를 넣으면 해당 3d박스 자세와 포즈를 출력하는 딥러닝 모델
(그림 출처: NVIDIA Isaac ROS CenterPose 문서)

![CenterPose 출력 예시 두 장. 왼쪽 시리얼 상자와 오른쪽 손에 든 병 위에 빨간 3D 박스와 빨강·초록·파랑 자세 축이 겹쳐 그려져, RGB 영상 한 장에서 물체의 3D 박스와 자세를 추정함을 보여준다](../assets/images/ai-worker-centerpose-output.webp)


#### 2. 수집 데이터 분석

![40개 위치별 성공 횟수를 5줄 × 8열 격자로 나타낸 두 개의 히트맵. GraspNet 310/400은 가장 먼 줄 X=0.295m에서 양 끝 위치만 6·3·9회 성공하고 X=0.340m 줄 가운데가 0~6회다. CenterPose 319/400은 가장 먼 줄에서 한 위치만 9회 성공하고 X=0.340m 줄은 한 위치를 빼고 모두 10회다. X=0.385m 이후 줄은 두 방식 모두 거의 10회다](../assets/images/ai-worker-grasp-success-grid.webp)

실패 171건 중 169건은 목표 자세에 맞는 팔 관절 각도를 구하는 역기구학(Inverse Kinematics, IK) 단계에서 후보가 모두 실패한 사례입니다. 

두 방식에서 성공률이 갈린 위치를 시각화해보았습니다. 1~4는 CenterPose만 모두 성공한 위치, 5~7은 GraspNet만 성공한 위치입니다.
분석 결과 ai worker의 팔의 안정적인 범위에는 centerpose가 성공률이 좋았고 애매한 범위는 centerpose가 아예못잡고 graspnet은 다양한 포즈에서 ik가 성공했습니다. 

![히트맵 1~7 위치를 한 행씩, 1~4는 왼쪽 묶음·5~7은 오른쪽 묶음에 배치하고, 각 묶음을 CenterPose와 GraspNet으로 나누고 각각 그리퍼 뒤(로봇 쪽) 정면 45°와 사선의 두 시점으로 본 파지 자세. 병 원통에 그리퍼를 두꺼운 선으로, 다가오는 방향을 가는 선으로 그렸다. CenterPose의 수평 자세는 1~4에서 초록, 5~7에서 빨강이다. GraspNet은 3을 빼고 아래로 기운 자세만 초록이고 나머지 두 자세는 빨강이며, 3은 세 자세 모두 빨강이다](../assets/images/ai-worker-grasp-direction-reach.webp)


#### 3. 장단점
#### CenterPose 분석
**1. 서 있는 병인데 추정 자세가 기울어 나옴**
CenterPose가 추정한 자세는 카메라에서 멀수록 더 기울었습니다.


![두 위치를 한 행씩, 왼쪽 머리 카메라 영상과 오른쪽 컬러 포인트클라우드에 CenterPose 추정 박스와 자세 축을 겹쳤다. 가운데 앞 줄(카메라 0.62m)은 영상에서 박스가 병에 맞고 기울기 7.9°이며, 포인트클라우드에서는 박스가 병보다 조금 위에 떠 있다. 가장 먼 줄 끝(0.79m)은 영상에서 박스가 35.7° 기울었고, 포인트클라우드에서는 박스가 병에서 크게 떨어진 공중에 떠 있다](../assets/images/ai-worker-centerpose-camera-cloud.webp)

자세도 고정된 자세가 잡기 좋은 자세로 안놓입니다. 그래서 위치는 depth로 보정하고, 그리퍼 방향은 추정 회전 대신 로봇베이스자세에 맞춘 고정 자세를 썼습니다.

![위 그림과 같은 두 위치에 보정 전 PnP 박스를 회색 점선, 보정 후 박스를 주황 실선으로 겹쳤다. 보정 후 박스는 depth로 다시 잡은 위치에 로봇 베이스 축에 맞춰 똑바로 서 있고, 빨강·초록·파랑 축은 고정 그리퍼 자세다. 포인트클라우드에서 공중에 떠 기울어 있던 회색 박스와 달리 주황 박스는 테이블 위 병 표면 바로 뒤에 선다. 병 중심과의 수평 거리는 가운데 앞 줄에서 3.7cm에서 0.5cm로, 가장 먼 줄 끝에서 18.3cm에서 2.6cm로 줄었다](../assets/images/ai-worker-centerpose-corrected.webp)

**2. 병 전용 모델이라 서 있는 원통형 밖의 물체는 자세를 맞추지 못함.** 
CenterPose는 오브젝트마다 네트워크를 따로 학습하며, 공개 가중치도 Objectron 9개 카테고리별로 나뉩니다.
같은 자리에 물체만 바꾸거나 병을 눕혀 시험했습니다.


![같은 테이블 자리에 물체만 바꾼 여덟 장면을 네 장씩 두 묶음으로 배치했다. 묶음마다 위 줄은 머리 카메라 확대 화면에 CenterPose 키포인트 박스를, 아래 줄은 같은 키포인트를 물체별 실제 크기로 PnP한 위치·회전 그대로의 3D 박스를 포인트클라우드 위에 겹쳤다. 빨강·초록·파랑 선은 추정 자세의 x축·세로축·z축이다. 각 칸 제목에 bottle 점수와 실제 세로축 대비 박스 세로축 각도를 적었다. 서 있는 녹차병 0.84·7°, 커피캔 0.88·3°, 머그컵 0.74·7°는 박스가 물체와 같은 방향으로 서 있다. 땅콩 봉지 0.37·25°, 군밤 봉지 0.44·21°는 박스가 기울고, 젤리 봉지는 0.23·26°로 임계값 미만이다. 흰 그릇 0.62·66°는 박스가 그릇 위 공중에 기울어 뜨고, 누운 녹차병 0.01·83°의 점선 박스는 테이블 아래로 들어가 있다](../assets/images/ai-worker-centerpose-objects.webp)
각 물체에 따른 자세가 대부분 기울어져있고 자세축도 로봇과 정면이지 않아 파지수집이 정확성이 떨어진다는 판단이 들었습니다.

### GR00T 학습

GraspNet 시연 310개와 CenterPose 시연 319개로 GR00T N1.7 정책을 각각 학습했습니다. 언어·영상 백본은 고정하고, 연결부와 동작 생성부만 미세 조정했습니다

첫 학습 단계에서 GPU 메모리가 부족해 고정한 백본을 16비트(BF16)로 불러오고 fused AdamW를 적용했습니다. RTX 5090(32 GB) 한 장에서 배치 크기 8, 학습률 0.0001로 정책마다 15만 스텝을 학습했습니다.

![GraspNet 시연 310개와 CenterPose 시연 319개로 학습한 GR00T N1.7의 손실 곡선. 150,000스텝까지 두 정책의 손실이 감소하며, 세로축은 로그 스케일이고 각 점은 1,000스텝 구간 평균이다](../assets/images/ai-worker-training-loss.webp)

### Inference

![GR00T 추론 흐름. GR00T N1.7(VLA)이 작업 지시와 관측값을 받아 16스텝 청크를 30 Hz로 출력한다. 파란 점선의 제어 루프가 L2 정렬로 접합 지점을 찾고, 100 Hz로 선형 보간한 뒤, 첫 0.2초를 블렌딩한다. 결과 관절 명령은 100 Hz로 ROS 2를 거쳐 Isaac Lab의 AI Worker에 전달된다](../assets/images/ai-worker-inference-setup.webp)

GR00T는 약 33.3 ms 간격의 관절 명령 16개를 한 청크로 예측합니다. 아래는 실제 추론 로그의 한 청크 경계를 연속 장면으로 풀어낸 과정입니다.

#### 새 청크에서 이어 붙일 위치 찾기

이전 명령 대기열의 마지막 값과 전체 관절값의 차이(L2 거리)가 가장 작은 스텝을 찾습니다. 정해진 탐색 범위 안에서 비교하며, 이 예시는 16스텝 전체가 범위에 들어갑니다. 그림의 점은 실행 순서로 놓았고, 연결선은 비교 관계를 나타냅니다.

![네 장면에서 같은 16개 명령 점을 유지한다. 이전 마지막 명령을 추가해 각 스텝과 비교하고, L2 거리가 가장 작은 6번을 선택한 다음 0~6번을 흐리게 하고 7번부터 연결한다](../assets/images/ai-worker-chunk-alignment.webp)

#### 10 ms마다 보낼 명령 채우기

남긴 스텝 사이를 채워 10 ms마다 명령을 보냅니다. 같은 청크의 오른팔 7번 관절에서 이웃한 두 명령을 확대했습니다. 시간은 새 청크 시작을 기준으로 합니다.

![33.3 ms와 66.7 ms의 두 관절 명령을 먼저 보여주고, 다음 장면에서 직선으로 연결한 뒤, 마지막 장면에서 40·50·60 ms에 해당하는 값을 초록 점으로 채운다](../assets/images/ai-worker-chunk-interpolation.webp)

#### 첫 0.2초에 새 명령으로 넘어가기

처음 0.2초 동안 이전 마지막 값과 보간한 새 명령을 섞습니다. 아래 선 위의 위치는 새 명령을 섞는 비율입니다. 이전 값은 고정되지만, 새 명령은 시점마다 달라집니다.

![시작, 0.1초, 0.2초의 세 장면. 이전 마지막 값은 30.66도로 고정되어 있고, 새 명령 비중이 약 5%, 52%, 100%로 늘면서 출력 점이 새 명령 쪽으로 이동한다](../assets/images/ai-worker-chunk-blending.webp)

## Results and Analysis

### Sim-to-Sim VLA

각 데이터로 별도로 학습한 정책을 같은 40개 위치에서 위치당 3회 평가했습니다.

![수집 히트맵과 같은 5줄 × 8열 격자에 정책 평가 위치별 성공 횟수(0~3)를 나타낸 두 개의 히트맵. 두 정책 모두 75/120이다. 가장 먼 줄 X=0.295m는 GraspNet 시연 정책이 Y=-0.92m에서 3회를 성공하고 나머지는 0~1회, CenterPose 시연 정책은 한 위치만 1회다. X=0.340m 줄 가운데는 두 정책 모두 0~1회다. 수집에서 모두 성공한 가장 가까운 줄 X=0.475m에서도 GraspNet 시연 정책은 Y=-0.62m에서 0회, CenterPose 시연 정책은 왼쪽 세 위치에서 1회씩만 성공했다](../assets/images/ai-worker-policy-success-grid.webp)

두 정책 모두 120회 중 75회 성공했습니다. 
실패 45회 중 32~33회가 데이터취득이 안된 가장 먼 두 줄에 몰렸습니다.

하지만 테스트 중 엔드이펙터 지터 현상으로 인한 테스트 정확성이 낫앗습니다.

### Action Chunking & Jitter Reduction

같은 추론 로그(청크 경계 298개)를 처리 단계만 바꿔 다시 계산했습니다. 지표는 경계부터 0.2초 동안 100 Hz 한 틱 사이에 양팔 관절 명령이 가장 크게 바뀐 값입니다.

| 경계 처리 | 중앙값 | 상위 5% |
| --- | --- | --- |
| 새 청크 첫 스텝부터 연결 | 2.3° | 17.0° |
| L2 정렬 + 보간 | 1.6° | 4.0° |
| L2 정렬 + 보간 + 블렌딩 | 0.5° | 1.4° |
| 참고: 청크 내부 | 0.5° | 1.4° |

블렌딩까지 적용하면 경계의 변화가 청크 내부와 같은 수준이 됩니다. 다른 추론 실행(경계 349개)에서도 같은 경향이었습니다(0.7°, 1.5°).
이 값은 로봇에 보낸 명령이고 실제 관절 궤적이 아닙니다. 이 처리를 적용한 평가에서도 일부 시도에서 팔 떨림이 보였으므로, 떨림은 명령 경계 밖의 원인까지 실제 궤적으로 측정해야 합니다.

### Sim-to-Real Transfer
 실물 AI Worker로 테스트를 진행할 예정입니다.

## Next Steps