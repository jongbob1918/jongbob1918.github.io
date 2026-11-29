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
environment :아이작랩에서 플라스틱병은 아래 배치로 10회씩 반복하여 총 400회 수집 


<video controls autoplay muted loop playsinline preload="metadata" aria-label="8배속 연속 자동 수집. Isaac Lab 정면 시점에서 AI Worker가 테이블 위 여러 위치에 놓인 병을 차례로 집어 드는 시도를 반복한다"><source src="../assets/videos/ai-worker-auto-recorder-8x.mp4" type="video/mp4"></video>


![Isaac Lab에서 5줄 × 8열 격자로 놓은 병 40개를 위에서 내려다본 장면. 위치를 보여주려고 한꺼번에 놓았고, 평가는 한 번에 병 1개로 진행했다](../assets/images/ai-worker-fixed40-locations.webp)

### Data Quality: GraspNet vs CenterPose
#### 1. 비교모델

**GraspNet (GSNet)**
3D point cloude 입력으로부터 물체를 안정적으로 집기 위한 최적의 6자유도그리퍼 자세를 예측하는 딥러닝 파지 추정 모델
![[Pasted image 20261128003231.png]]



**CenterPose**
rgb이미지를 넣으면 해당 3d박스 자세와 포즈를 출력하는 딥러닝 모델

![[Pasted image 20261128003640.png]]


#### 2. 수집 데이터 분석

![40개 위치별 성공 횟수를 5줄 × 8열 격자로 나타낸 두 개의 히트맵. GraspNet 310/400은 가장 먼 줄 X=0.295m에서 양 끝 위치만 6·3·9회 성공하고 X=0.340m 줄 가운데가 0~6회다. CenterPose 319/400은 가장 먼 줄에서 한 위치만 9회 성공하고 X=0.340m 줄은 한 위치를 빼고 모두 10회다. X=0.385m 이후 줄은 두 방식 모두 거의 10회다](../assets/images/ai-worker-grasp-success-grid.webp)

실패 171건 중 169건은 목표 자세에 맞는 팔 관절 각도를 구하는 역기구학(Inverse Kinematics, IK) 단계에서 후보가 모두 탈락한 사례입니다. 

두 방식에서 성공률이 갈린 위치를 시각화해보았습니다. 1~4는 CenterPose만 모두 성공한 위치, 5~7은 GraspNet만 성공한 위치입니다.
분석 결과 ai worker의 팔의 안정적인 범위에는 centerpose가 성공률이 좋았고 애매한 범위는 centerpose가 아예못잡고 graspnet은 다양한 포즈에서 ik가 성공했습니다. 

![히트맵 1~7 위치를 한 행씩, 왼쪽 CenterPose와 오른쪽 GraspNet으로 나누고 각각 그리퍼 뒤(로봇 쪽) 정면 45°와 사선의 두 시점으로 본 파지 자세. 병 원통에 그리퍼를 두꺼운 선으로, 다가오는 방향을 가는 선으로 그렸다. CenterPose의 수평 자세는 1~4에서 초록, 5~7에서 빨강이다. GraspNet은 3을 빼고 아래로 기운 자세만 초록이고 나머지 두 자세는 빨강이며, 3은 세 자세 모두 빨강이다](../assets/images/ai-worker-grasp-direction-reach.webp)


#### 3. 장단점
#### CenterPose 분석
**1. 서 있는 병인데 추정 자세가 기울어 나옴.**
병은 항상 세워 두었지만, CenterPose가 추정한 높이축은 수직에서 기울어 나왔습니다. 수집 실험의 CenterPose 시도 398회에서 이 각도를 위치별로 쟀습니다.

가장 가까운 줄 가운데는 기울기 중앙값이 7.9°였고, 가장 먼 줄 끝은 35.7°로 가장 컸습니다. 같은 줄에서도 양 끝으로 갈수록 커졌습니다(가장 가까운 줄 가운데 7.9°, 끝 21.0°). 398회 전체에서 기울기와 카메라까지 거리의 상관계수는 0.87입니다. 다만 먼 위치일수록 카메라가 낮은 각도로 보게 되어, 거리와 보는 각도 중 무엇이 원인인지는 나누지 못했습니다.

아래는 위치마다 기울기가 중앙값인 시도입니다. 주황 박스는 CenterPose 추정 박스, 초록 선은 추정 높이축입니다. 오른쪽은 같은 장면을 시뮬레이터에서 다시 렌더링해 depth로 만든 포인트클라우드이고, 박스는 depth 보정 전 PnP 위치입니다.

![두 위치를 한 행씩, 왼쪽 머리 카메라 영상과 오른쪽 컬러 포인트클라우드에 CenterPose 추정 박스와 자세 축을 겹쳤다. 가운데 앞 줄(카메라 0.62m)은 영상에서 박스가 병에 맞고 기울기 7.9°이며, 포인트클라우드에서는 박스가 병보다 조금 위에 떠 있다. 가장 먼 줄 끝(0.79m)은 영상에서 박스가 35.7° 기울었고, 포인트클라우드에서는 박스가 병에서 크게 떨어진 공중에 떠 있다](../assets/images/ai-worker-centerpose-camera-cloud.webp)

그래서 파지에는 CenterPose의 회전을 쓰지 않고 위치만 썼습니다. 그리퍼 방향은 로봇 베이스 축에 맞춘 고정 자세로 두었습니다.

위치도 PnP 결과를 그대로 쓰지 않았습니다. PnP는 병 크기를 평균값(0.068 × 0.220 × 0.068 m)으로 고정해 풀기 때문에, 실제 병과 크기가 다르면 거리가 그 비율만큼 틀립니다. 그래서 PnP 중심을 영상에 투영한 픽셀 주변 5×5 depth의 중앙값으로 병 표면까지 거리를 구하고, 고정 크기 치수 평균의 절반(약 6 cm)을 더해 중심 위치를 다시 정했습니다.

고정 자세는 서 있는 병만 가정한 휴리스틱입니다. 같은 위치에서 늘 같은 자세가 나와 같은 위치 성공 시연끼리 파지 위치 편차 중앙값은 0.3 mm, 방향 편차는 0.0°였지만, 그 자세로 팔이 닿지 않는 위치에서는 다른 방향을 시도할 수 없었습니다. 앞의 히트맵에서 CenterPose가 가장 먼 줄에서 80회 중 9회만 성공하고, 5~7 위치에서 수평 자세가 IK를 통과하지 못한 것이 이 경우입니다.

**2. 물체 종류마다 모델이 따로 필요하고, 점수로 종류를 가리지 못함.** CenterPose는 병·시리얼 상자처럼 범주별로 모델이 나뉩니다. 쇼룸 에셋 11종 × 회전 3개로 시험했을 때(추가 학습 없음, 임계값 0.3) 병 모델은 플라스틱 병뿐 아니라 커피캔 5종(15/15장)과 과자 봉지(땅콩 3/3, 군밤 2/3)에도 병으로 반응했습니다.

**3. 화면에서 작게 보이면 검출하지 못함.** 같은 시험에서 카메라 전체 화면(672×376)을 넣으면 병 9장 중 0장, 병 주변을 잘라 넣으면 9장 모두 검출했습니다. 수집 실험은 1280×720에서 병이 약 160~180px 높이로 보여 검출됐습니다.

![CenterPose 병 모델 검출 결과. 각 줄 왼쪽은 머리 카메라 전체 화면이고 오른쪽 세 칸은 물체 주변을 확대한 0°·90°·180° 입력이다. 녹차병, 커피캔 TOP 더 블랙, 땅콩 믹스 봉지 모두 확대 입력에서 bottle 점수 0.4~0.93으로 3D 박스가 그려지고, 젤리 봉지는 90°에서만 검출된다](../assets/images/ai-worker-centerpose-categories.webp)



### GR00T 학습

GraspNet 시연 310개와 CenterPose 시연 319개로 GR00T N1.7 정책을 각각 학습했습니다. 언어·영상 백본은 고정하고, 연결부와 동작 생성부만 미세 조정했습니다(약 16.2억 파라미터).

첫 학습 단계에서 GPU 메모리가 부족해 고정한 백본을 16비트(BF16)로 불러오고 fused AdamW를 적용했습니다. RTX 5090(32 GB) 한 장에서 배치 크기 8, 학습률 0.0001로 정책마다 15만 스텝을 학습했습니다.

![GraspNet 시연 310개와 CenterPose 시연 319개로 학습한 GR00T N1.7의 손실 곡선. 150,000스텝까지 두 정책의 손실이 감소하며, 세로축은 로그 스케일이고 각 점은 1,000스텝 구간 평균이다](../assets/images/ai-worker-training-loss.webp)

### Inference

![GR00T 추론 흐름. GR00T N1.7(VLA)이 작업 지시와 관측값을 받아 16스텝 청크를 30 Hz로 출력한다. 파란 점선의 제어 루프가 L2 정렬로 접합 지점을 찾고, 100 Hz로 선형 보간한 뒤, 첫 0.2초를 블렌딩한다. 결과 관절 명령은 100 Hz로 ROS 2를 거쳐 Isaac Lab의 AI Worker에 전달된다](../assets/images/ai-worker-inference-setup.webp)

## Results and Analysis

### Sim-to-Sim VLA

각 데이터로 별도로 학습한 정책을 같은 40개 위치에서 위치당 3회 평가했습니다. 시도당 제한 시간은 30초이며 성공 기준은 수집과 같습니다.

| 정책 학습 데이터 | 전체 | X=0.295 | X=0.340 | X=0.385 | X=0.430 | X=0.475 |
| --- | --- | --- | --- | --- | --- | --- |
| GraspNet 시연 310개 | 75/120 | 5/24 | 11/24 | 19/24 | 22/24 | 18/24 |
| CenterPose 시연 319개 | 75/120 | 1/24 | 14/24 | 20/24 | 22/24 | 18/24 |

CenterPose 방식은 같은 위치에서 파지 자세 편차가 작았습니다. 두 정책의 전체 파지 성공 횟수는 같았고, 위치별 결과에는 차이가 있었습니다. 위치당 평가 횟수는 3회였습니다. 서 있는 병의 시연 수집에는 CenterPose 방식을 사용했습니다. GraspNet의 다른 형상 파지 성능은 추가 검증이 필요합니다.

팔 떨림이 일부 시도에 영향을 줬습니다. 정책 실패를 떨림, 도달 범위, 충돌 등 원인별로 분류하지 못해, 떨림이 성공률에 미친 영향은 아직 수치로 분리하지 못했습니다.

### Action Chunking & Jitter Reduction

Phase 2에서 청크 경계의 명령 변화와 팔 떨림을 측정하고, 청크 블렌딩·스무딩 적용 전후를 같은 평가 조건으로 비교할 계획입니다.

### Sim-to-Real Transfer

Phase 3에서 실물 AI Worker로 정책을 옮기고, 센서·좌표계·제어 주기 차이가 파지에 미치는 영향을 검증할 계획입니다.

## Next Steps

로봇 팔 떨림이 일부 시험에 영향을 줬습니다. 가장 먼 줄에 집중된 역기구학 탈락은 관절 한계와 충돌 중 어느 쪽이 원인인지 구분하지 못했습니다.

학습에 사용하지 않은 위치, 누운 병과 다른 형상, 실물 로봇은 추가 검증이 필요합니다.

다음 실험에서는 역기구학 탈락을 관절 한계와 충돌로 구분하고, 미학습 위치·다른 형상으로 평가를 확장합니다. 청크 블렌딩과 스무딩으로 떨림을 줄인 뒤 실물 AI Worker에서 전이를 검증할 계획입니다.

