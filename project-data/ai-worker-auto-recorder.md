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
overview: 최근 피지컬 AI 분야에서는 VLA 모델과 모방학습을 통해 정교한 로봇 제어가 가능해졌습니다. 하지만 고품질 학습 데이터를 수동 텔레오퍼레이션으로 확보하는 데 막대한 비용과 시간이 소모됩니다. 이 병목을 해결하기 위해, 기존 로보티즈 오픈소스 기반에 파지 추정 모델과 규칙 기반 모션 플래닝을 결합해 ROBOTIS AI Worker가 스스로 물체를 파지하고 성공한 에피소드만 선별·저장하는 자율 데이터 수집 파이프라인을 추가 구축했습니다. 약 6시간 동안 800회 시도를 수행해 629개의 성공 데모(순수 녹화 2.98시간 분량, 성공률 78.6%)를 확보했습니다. 이후 실물 사진에 맞춰 시뮬레이션 카메라를 조정하고 새 시연 557개로 재학습했습니다. 근거리에서 병의 라벨이 정면을 향하도록 놓은 실물 테스트에서 16회 중 10회(62.5%) 성공했습니다.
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

> [!info]- ROS 2 노드·토픽 상세 구조
>
> ![웹 화면 클릭이 cyclo_intelligence의 auto_recorder_node로 전달되고, grasp_server의 GraspNet 추론 결과로 ai_worker 컨트롤러가 8단계 파지 동작을 실행하며 cyclo_data가 센서·명령을 기록하는 상세 구조](../assets/images/ai-worker-auto-record-architecture.webp)



### Data Collection

#### Task : Pick up the plastic bottle
**environment** : Isaac lab에서 플라스틱병 아래 배치로 같은 위치에서10회씩 반복하여 총 400회 수집

<video controls autoplay muted loop playsinline preload="metadata" aria-label="8배속 연속 자동 수집. Isaac Lab 정면 시점에서 AI Worker가 테이블 위 여러 위치에 놓인 병을 차례로 집어 드는 시도를 반복한다"><source src="../assets/videos/ai-worker-auto-recorder-8x.mp4" type="video/mp4"></video>


![Isaac Lab에서 5줄 × 8열 격자로 놓은 병 40개를 위에서 내려다본 장면. 위치를 보여주려고 한꺼번에 놓았고, 평가는 한 번에 병 1개로 진행했다](../assets/images/ai-worker-fixed40-locations.webp)

학습성공 : GraspNet 시연 310개, CenterPose 시연 319개

> [!info]- Data Quality: GraspNet vs CenterPose
>
> #### 1. 비교모델
>
> **GraspNet (GSNet)**
> 3D point cloud 입력으로부터 물체를 안정적으로 집기 위한 최적의 6자유도 그리퍼 자세를 예측하는 딥러닝 파지 추정 모델
> (그림 출처: GraspNet-1Billion 논문, Fang et al., CVPR 2020)
>
> ![GraspNet 구조도. 왼쪽 N×3 점군 입력이 Point Encoder·Decoder를 거쳐 M개 샘플 특징이 되고, ApproachNet이 물체 여부와 접근 방향 점수를 낸다. Group and Align으로 묶은 K개 원통 영역을 OperationNet과 ToleranceNet이 처리해 그리퍼 회전·폭·깊이와 허용 범위를 예측하고, Filtering 뒤 오른쪽 점군 위에 K′개 그리퍼 자세가 출력된다](../assets/images/ai-worker-graspnet-architecture.webp)
>
> **CenterPose**
> rgb이미지를 넣으면 해당 3d박스 자세와 포즈를 출력하는 딥러닝 모델
> (그림 출처: NVIDIA Isaac ROS CenterPose 문서)
>
> ![CenterPose 출력 예시 두 장. 왼쪽 시리얼 상자와 오른쪽 손에 든 병 위에 빨간 3D 박스와 빨강·초록·파랑 자세 축이 겹쳐 그려져, RGB 영상 한 장에서 물체의 3D 박스와 자세를 추정함을 보여준다](../assets/images/ai-worker-centerpose-output.webp)
>
> #### 2. 수집 데이터 분석
>
> ![위에서 내려다본 테이블 사진 위에 40개 위치별 성공 횟수를 5줄 × 8열 칸으로 겹친 두 개의 히트맵. 사진 아래쪽이 로봇이고, 칸은 테이블 가운데 앞쪽에 모여 있다. GraspNet 310/400은 로봇에서 가장 먼 줄 X=0.295m에서 양 끝 위치만 6·3·9회 성공하고 X=0.340m 줄 가운데가 0\~6회다. CenterPose 319/400은 가장 먼 줄에서 왼쪽 끝 한 위치만 9회 성공하고 X=0.340m 줄은 한 위치를 빼고 모두 10회다. 로봇에 가까운 X=0.385m 이후 줄은 두 방식 모두 거의 10회다](../assets/images/ai-worker-grasp-success-grid.webp)
>
> 실패 171건 중 169건은 목표 자세에 맞는 팔 관절 각도를 구하는 역기구학(Inverse Kinematics) 단계에서 모두 실패한 사례입니다.
>
> 두 방식에서 성공률이 갈린 위치를 시각화해보았습니다.
> 1\~4는 CenterPose만 모두 성공한 위치, 5\~7은 GraspNet만 성공한 위치입니다.
> 분석 결과 ai worker의 팔의 안정적인 범위에는 centerpose가 성공률이 좋았고 애매한 범위는 centerpose가 아예못잡고 graspnet은 다양한 포즈에서 ik가 성공했습니다.
>
> ![히트맵 1\~7 위치를 한 행씩, 1\~4는 왼쪽 묶음·5\~7은 오른쪽 묶음에 배치하고, 각 묶음을 CenterPose와 GraspNet으로 나누고 각각 그리퍼 뒤(로봇 쪽) 정면 45°와 사선의 두 시점으로 본 파지 자세. 병 원통에 그리퍼를 두꺼운 선으로, 다가오는 방향을 가는 선으로 그렸다. CenterPose의 수평 자세는 1\~4에서 초록, 5\~7에서 빨강이다. GraspNet은 3을 빼고 아래로 기운 자세만 초록이고 나머지 두 자세는 빨강이며, 3은 세 자세 모두 빨강이다](../assets/images/ai-worker-grasp-direction-reach.webp)
>
> #### 3. 장단점
>
> #### GraspNet 분석
> 모델이 출력한 후보 중 클릭 지점 10cm 안에 있는 후보를 대상으로, 로봇 정면과의 각도 차이와 클릭 지점까지의 거리를 감점해 선택했습니다.
>
> 이 기준으로 수집했을 때도 같은 병 위치에서 파지 자세가 달라졌습니다. GraspNet은 입력 점군을 무작위로 샘플링하며, 이번 수집에서는 반복마다 다른 시드를 사용했습니다.
>
> ![5×8 병 배치의 위치·방향 편차를 두 모델에 동일한 색상 범위로 표시한다. 회색은 성공 2회 미만이며, A는 방향 편차가 중앙값에 가장 가까운 p30, B는 최대인 p38이다](../assets/images/ai-worker-grasp-consistency.webp)
>
> ![A와 B 위치에서 두 모델이 성공한 10회의 파지 목표 자세. 네 장면의 시점이 함께 360도 회전하며, 목표 자세는 고정되어 있다. 주황은 CenterPose, 파랑은 GraspNet이고 병은 크기 비교용 도형이다](../assets/videos/ai-worker-grasp-consistency-rotation.mp4 "../assets/images/ai-worker-grasp-consistency-rotation.webp")
>
> #### CenterPose 분석
> **1. 서 있는 병인데 추정 자세가 기울어 나옴**
> CenterPose가 추정한 자세는 카메라에서 멀수록 더 기울었습니다.
>
> ![두 위치를 한 행씩, 왼쪽 머리 카메라 영상과 오른쪽 컬러 포인트클라우드에 CenterPose 추정 박스와 자세 축을 겹쳤다. 가운데 앞 줄(카메라 0.62m)은 영상에서 박스가 병에 맞고 기울기 7.9°이며, 포인트클라우드에서는 박스가 병보다 조금 위에 떠 있다. 가장 먼 줄 끝(0.79m)은 영상에서 박스가 35.7° 기울었고, 포인트클라우드에서는 박스가 병에서 크게 떨어진 공중에 떠 있다](../assets/images/ai-worker-centerpose-camera-cloud.webp)
>
> **뎁스 보정** : 자세도 고정된 자세가 잡기 좋은 자세로 안놓입니다. 그래서 위치는 depth로 보정하고, 그리퍼 방향은 추정 회전 대신 로봇베이스자세에 맞춘 고정 자세를 썼습니다.
>
> ![위 그림과 같은 두 위치에 보정 전 PnP 박스를 회색 점선, 보정 후 박스를 주황 실선으로 겹쳤다. 보정 후 박스는 depth로 다시 잡은 위치에 로봇 베이스 축에 맞춰 똑바로 서 있고, 빨강·초록·파랑 축은 고정 그리퍼 자세다. 포인트클라우드에서 공중에 떠 기울어 있던 회색 박스와 달리 주황 박스는 테이블 위 병 표면 바로 뒤에 선다. 병 중심과의 수평 거리는 가운데 앞 줄에서 3.7cm에서 0.5cm로, 가장 먼 줄 끝에서 18.3cm에서 2.6cm로 줄었다](../assets/images/ai-worker-centerpose-corrected.webp)
>
> **2. 병 전용 모델이라 서 있는 원통형 밖의 물체는 자세를 맞추지 못함.**
> CenterPose모델은 오브젝트마다 따로 모델을 학습합니다. 지금 사용한 모델은 병 카테고리로 학습된 모델을 사용하고있습니다. 다른 물체나 일반화되게 사용하기에는 매번 비슷한 물체로 학습된 모델로 변경해주거나, 같은 모델을 정확도가 낮게 사용해야합니다.
>
> <병 카데고리 모델로 다른 물체를 테스트 시각화>
> 각 물체에 따른 자세가 대부분 기울어져있고 자세축도 로봇과 정면이지 않아 파지수집이 정확성이 떨어진다는 판단이 들었습니다.
>
> ![같은 테이블 자리에 물체만 바꾼 여덟 장면을 네 장씩 두 묶음으로 배치했다. 묶음마다 위 줄은 머리 카메라 확대 화면에 CenterPose 키포인트 박스를, 아래 줄은 같은 키포인트를 물체별 실제 크기로 PnP한 위치·회전 그대로의 3D 박스를 포인트클라우드 위에 겹쳤다. 빨강·초록·파랑 선은 추정 자세의 x축·세로축·z축이다. 서 있는 녹차병 0.84·7°, 커피캔 0.88·3°, 머그컵 0.74·7°는 박스가 물체와 같은 방향으로 서 있다. 땅콩 봉지 0.37·25°, 군밤 봉지 0.44·21°는 박스가 기울고, 젤리 봉지는 0.23·26°로 임계값 미만이다. 흰 그릇 0.62·66°는 박스가 그릇 위 공중에 기울어 뜨고, 누운 녹차병 0.01·83°의 점선 박스는 테이블 아래로 들어가 있다](../assets/images/ai-worker-centerpose-objects.webp)
>
> 더 정확한 성능 비교를 위해 각각 두가지 데이터를 vla모델을 학습시켜 정확도 테스트를 진행하였습니다.



## GR00T 학습과 추론

### Model Train
Dataset : GraspNet 시연 310개, CenterPose 시연 319개 각각
Model : Nvidia GR00T N1.7 projector + diffusion action head fine turning
Train GPU  : Nvidia RTX 5090

문제상황 :  모델 파인튜닝시 GPU 메모리 부족현상 발생(Out of Memory, OOM)
수정 : VLM 백본을 기본 fp32 -> 16비트(BF16)로프리징, 학습 시 AdamW -> fused AdamW를 적용
batch : 8
learning rate : 0.0001
Step : 150,000

![GraspNet 시연 310개와 CenterPose 시연 319개로 학습한 GR00T N1.7의 손실 곡선. 150,000스텝까지 두 정책의 손실이 감소하며, 세로축은 로그 스케일이고 각 점은 1,000스텝 구간 평균이다](../assets/images/ai-worker-training-loss.webp)

### Inference
**기존 cyclo intelligence inference pipeline**

![GR00T 추론 흐름. GR00T N1.7(VLA)이 작업 지시와 관측값을 받아 15 Hz 간격의 관절 명령 16개를 한 청크로 예측한다. 파란 점선의 제어 루프가 L2 정렬로 접합 지점을 찾고, 100 Hz로 선형 보간한 뒤, 첫 0.2초를 선형 블렌딩한다. 결과 관절 명령은 100 Hz로 ROS 2를 거쳐 Isaac Lab의 AI Worker에 전달된다](../assets/images/ai-worker-inference-setup.webp)

> [!info]- 상세 작동방식
>
> **L2 정렬**
> 각 점은 청크 안의 한 시점에 실행할 관절 명령입니다. 새 청크를 처음부터 쓰지 않고, 이전 청크의 마지막 명령과 관절값이 가장 가까운 스텝을 찾아 그다음부터 연결합니다
>
> ![시간순 명령 16개 중 이전 마지막 명령과 L2 거리가 가장 작은 6번을 찾고, 앞부분을 건너뛴 뒤 7번부터 연결하는 두 장면](../assets/images/ai-worker-chunk-alignment.webp)
>
> **선형 보간 작동방식**
> 15 Hz 명령 사이(약 66.7 ms)를 선형 보간해, 로봇에 100 Hz(10 ms 간격)로 보냅니다.
>
> ![15 Hz 선형 보간 설명용 예시. 66.7 ms 동안 20도에서 30도로 변하는 두 명령 사이에 10 ms 간격의 값을 초록 점으로 채운다](../assets/images/ai-worker-chunk-interpolation.webp)
>
> **청크 경계의 선형 블렌딩**
> 청크가 바뀔 때마다 처음 0.2초 동안 이전 마지막 명령과 보간한 새 명령을 가중 평균합니다.
>
> ![설명용 관절 명령 시간 그래프. 이전 청크의 마지막 값에서 파란 출력선이 출발해 초록 점선의 새 명령으로 합류하며, 청크 경계 뒤 0.2초가 강조되어 있다](../assets/images/ai-worker-chunk-blending.webp)

## Results 1: Sim-to-Sim & 제어 개선

### Sim-to-Sim VLA
**시뮬레이션 내 각 데이터셋 모델 성공률**

| Training data | Success rate   |
| ------------- | -------------- |
| GraspNet      | 88/120 (73.3%) |
| CenterPose    | 95/120 (79.2%) |

![같은 테이블 배경 위 GraspNet과 CenterPose 정책의 위치별 파지·복귀 성공 횟수. 평활화 OFF·100 Hz에서 40개 위치를 각각 3회 평가했으며 GraspNet은 88/120, CenterPose는 95/120이다. 로봇은 그림 아래에 있고 먼 줄의 성공 횟수는 각각 7/24와 8/24이다](../assets/images/ai-worker-policy-return-grid.webp)


> [!info]- 떨림이 나타난 장면과 평활화 전후 관절 명령
>
> ##### 떨림으로 인한 정책 정확성 평가 저하
>  모델 정책의 비교평가에서 물체에 접근하고 파지를 시도하는 동안 떨림이 나타났습니다.  이 떨림이 모델학습에 모델자체 문제인지
>
> ![GraspNet 재평가 실패 영상 네 개의 접근과 파지 시도 구간을 정상 속도로 동시에 보여주는 7초 영상. 왼쪽 위부터 p00 3회차, p06 1회차, p07 3회차, p22 2회차](../assets/videos/ai-worker-grasp-failures-quad.mp4 "../assets/images/ai-worker-grasp-failures-quad.webp")
>
>
>
> ##### 청크 내 평활화 적용
> 청크에 Savitzky–Golay 필터(비교 이웃수 : 9, 계산 평활화 방정식 차수 : 2)를 적용했습니다.
> 처리 순서 : 청크 예측 → 평활화 → L2 정렬 → 100 Hz 보간 → 청크 간 블렌딩
>
> 위 원본 청크에 같은 필터를 적용해 비교했습니다.
>
> ![같은 15 Hz 손목 관절 청크의 원본과 창 크기 9·2차 평활화 결과. 원본의 스텝별 급격한 변화가 완만해진다](../assets/images/ai-worker-smoothed-chunk-15hz.webp)
>
> 아래는 같은 초기 장면(p39)에서 OFF/ON을 각각 실행한 100 Hz 손목 관절 명령입니다.
>
> ![같은 초기 장면에서 각각 실행한 평활화 OFF와 ON의 100 Hz 손목 관절 명령. 첫 명령 시점을 기준으로 약 30초 동안의 명령을 비교한다](../assets/images/ai-worker-savgol-trial-100hz.webp)
>
> ##### 시뮬레이션 동작 비교
>
> 정책 명령 15 Hz·제어 100 Hz로 같은 초기 장면에서 30초씩 1회 실행했습니다.
>
> ![같은 초기 장면에서 실행한 GraspNet 정책의 시뮬레이션 비교. 왼쪽은 평활화 OFF, 오른쪽은 ON이며 정책 15 Hz·제어 100 Hz 조건으로 각각 한 번 실행했다](../assets/videos/ai-worker-savgol-trial.mp4 "../assets/images/ai-worker-savgol-trial-poster.webp")

##### 평활화 적용 후 파지·복귀 평가
평활화 외 조건(정책 명령 15 Hz, 제어 100 Hz, 같은 40개 위치 × 3회)을 같게 두고 파지·복귀 성공 횟수를 비교했습니다.

**평활화 적용 후 위치별 성공 횟수**

| 학습 데이터     |        평활화 OFF |         평활화 ON | 성공률 차이 |
| ---------- | -------------: | -------------: | -----: |
| GraspNet   | 88/120 (73.3%) | 98/120 (81.7%) | +8.3%p |
| CenterPose | 95/120 (79.2%) | 95/120 (79.2%) |  0.0%p |

> [!info]- 평활화 후 위치별 파지·복귀 성공 횟수
>
> ![100 Hz·청크 평활화 ON에서 위치별 파지·복귀 성공 횟수. 왼쪽 GraspNet은 98/120, 오른쪽 CenterPose는 95/120이다. 각 칸은 3회 중 성공 횟수이고 로봇은 아래쪽에 있다](../assets/images/ai-worker-savgol-100hz.webp)

## Results 2: Sim-to-Real 실물 배포

### 1차 실물 테스트에서 병을 놓친 장면

시뮬레이션에서 병을 집던 정책을 실물 AI Worker에 적용했습니다. 아래 4배속 장면에서는 그리퍼가 병 옆으로 내려가고 병은 테이블에 남았습니다.

![1차 실물 테스트에서 그리퍼가 병을 감싸지 못하고 옆으로 내려가는 장면](../assets/videos/ai-worker-real-miss.mp4 "../assets/images/ai-worker-real-miss.webp")

### 실물 사진을 기준으로 시뮬레이션 카메라 조정

로봇이 보는 화면부터 비교했습니다. 머리 카메라에서는 테이블이 차지하는 폭이, 손목 카메라에서는 그리퍼와 병이 보이는 위치가 달랐습니다. 실물 사진에 맞춰 시뮬레이션 카메라의 위치·방향과 화각을 조정했습니다.

> [!info]- 실물·시뮬레이션 영상과 RViz 화각 비교
>
> 위는 실물, 아래는 조정 후 시뮬레이션입니다. 가운데는 머리, 양옆은 손목 카메라입니다. 병의 위치가 달라 화면 구도를 비교하는 용도로만 사용했습니다.
>
> ![실물과 조정 후 시뮬레이션에서 테이블 모서리와 양쪽 그리퍼가 각 카메라에 들어오는 범위](../assets/images/ai-worker-real-sim-views.png)
>
> 로봇 시각화 도구(RViz)에서 같은 관절 자세에 두 설정을 적용했습니다. 주황색은 기존 시야, 청록색은 조정 후 시야입니다. 머리 카메라의 가로 화각은 103.5°에서 79.2°로 좁히고, 왼쪽과 오른쪽 손목은 각각 60.4°에서 78.8°와 79.4°로 넓혔습니다.
>
> ![RViz에서 오른쪽 주황색 로봇의 기존 시야와 왼쪽 청록색 로봇의 조정 후 시야를 원본 센서 기준으로 비교한 화면](../assets/images/ai-worker-rviz-frustums.png)
>
> 머리 카메라의 위치는 13.9 mm, 방향은 9.2° 달라졌습니다. 두 시뮬레이션 설정 간 차이이며 실물 카메라의 캘리브레이션 오차는 따로 측정하지 않았습니다.
>
> ![동일한 로봇 머리에 겹쳐 표시한 기존 카메라의 주황색 광축과 조정 후 청록색 광축](../assets/images/ai-worker-rviz-head.png)

### 시연 557개를 다시 수집해 학습

카메라를 옮기면 그리퍼에 가려지던 병이 보이기도 합니다. 기존 영상의 색과 크기만 바꿔서는 이 변화를 재현하기 어려워, 조정한 시뮬레이션에서 CenterPose로 다시 수집했습니다. 머리와 양쪽 손목 영상, 로봇 상태와 동작을 초당 15프레임으로 기록했습니다.

> [!info]- 채도 조정과 2D 이미지 증강, 재수집의 차이
>
> **렌더링 단계**에서 조명을 고정하고 채도 배율 0.9, 1.0, 1.1, 1.2를 비교했습니다. 1.2에서는 테이블의 노란색과 녹색이 과해 보였습니다. 병을 밝게 만든 추가 수집에서는 채도를 1.0으로 두고 병 텍스처의 색상값을 1.6배로 조정했습니다.
>
> **재수집 단계**에서는 병의 회전 방향을 고정하고 촬영 조건을 바꿨습니다. 조명 4조건에서 348개, 로봇의 시작 위치·방향 6조건에서 166개, 병을 밝게 한 조건에서 43개를 확보했습니다. 모두 시뮬레이션에서 성공한 시연입니다.
>
> **학습 단계**에서는 같은 시연을 읽을 때마다 화면 일부를 무작위로 잘라 내고 색을 바꿨습니다. 각 영상을 정사각형으로 패딩하고 256×256으로 줄인 뒤 95% 영역을 잘라 원래 입력 크기로 복원했습니다. [색상 증강(ColorJitter)](https://docs.pytorch.org/vision/stable/generated/torchvision.transforms.ColorJitter.html)의 채도 설정값 0.5는 배율을 0.5에서 1.5 사이로 바꿉니다. 추론할 때는 중앙을 자르고 색상 증강은 끕니다.
>
> **단일 모델**은 새 시연 557개만 사용했습니다. **믹스 모델**은 새 시연 557개와 기존 CenterPose 시연 319개를 각각 90%, 10% 확률로 뽑아 학습했습니다.

> [!info]- 같은 정책으로 시뮬레이션 카메라 설정만 바꾼 결과
>
> 새 시연으로 15만 스텝 학습한 단일 모델을 사용했습니다. 조명과 초기 자세를 고정하고 40개 위치에서 2회씩 실행했습니다. 30초 안에 병이 5 mm 이상 들린 상태를 0.5초 이상 유지하면 성공으로 셌습니다.
>
> 기존 카메라에서는 80회 중 17회(21.25%), 조정한 카메라에서는 80회 중 56회(70%) 병을 들어 올렸습니다. 이 비교는 학습 때와 카메라 구도가 달라지면 같은 정책의 결과도 달라진다는 점을 보여줍니다. 실물에서의 개선 폭이나 복귀 성능은 이 실험으로 알 수 없습니다.

### 재학습 후 2차 실물 테스트

실물 로봇은 **16회 중 10회(62.5%)** 성공했습니다. 병은 로봇 가까이에 세우고 학습 때처럼 라벨이 정면을 향하도록 놓았습니다. 먼 위치나 라벨을 돌린 조건은 이 수치에 포함되지 않습니다.

영상은 4배속입니다. 처음 8초는 네 위치를 동시에 보여주고, 이어서 단일 모델 두 장면과 믹스 모델 한 장면을 차례로 보여줍니다. 병을 들어 올리는 구간까지만 편집했습니다.

![실물 AI Worker가 좌우의 녹차병에 접근해 집어 올리는 네 장면과 그리퍼가 닫히는 과정을 크게 보여주는 세 장면](../assets/videos/ai-worker-real-picks.mp4 "../assets/images/ai-worker-real-picks.webp")

## Failure Analysis & Limitations

### 모델에 따라 달라진 복귀 실패 방향

새 시연만 학습한 단일 모델은 왼쪽에서 병을 잡고도 팔이 시작 자세로 돌아오지 못하는 경우가 있었습니다. 기존 시연도 섞어 학습한 믹스 모델은 왼쪽에서 복귀했지만 오른쪽에서 같은 문제가 나타났습니다. 이 사례만으로는 어느 모델이 더 안정적인지는 판단하기 어렵습니다.

> [!info]- 좌우 복귀 차이에 대한 가설과 검증 계획
>
> 두 학습 데이터에서 좌우 위치별 복귀 궤적의 분포가 다르면, 데이터를 섞을 때 한쪽 팔이 학습하는 복귀 동작도 달라질 수 있습니다. 실물의 양쪽 손목 카메라가 서로 다른 각도로 그리퍼를 보는 영향도 확인해야 합니다.
>
> 먼저 같은 거리의 좌우 대칭 위치에서 두 모델을 같은 횟수로 테스트하고, 파지 성공 횟수와 그중 복귀한 횟수를 따로 기록할 계획입니다. 복귀에 실패한 구간의 관절 명령과 실제 관절값을 비교해 정책이 복귀를 지시했는지부터 확인하겠습니다.

### 다음 평가에서 바꿀 조건

현재 실물 결과는 녹차병 한 종류와 근거리 정면 라벨 조건에 한정됩니다. 다음에는 거리와 라벨 방향을 하나씩 바꾸고, 이후 병의 모양과 놓인 자세를 바꿔 적용 범위를 확인할 계획입니다.

> [!info]- 자동 수집과 제어에 남은 한계
>
> **1. 클릭 위치에 영향을 받는 대상 선택**
> GraspNet은 클릭 지점 주변에서 파지 후보를 찾으므로, 같은 물체라도 사람이 클릭한 위치에 따라 결과가 달라질 수 있습니다. 좀더 강건한 기법을 추가할려고합니다.
>
> **2. 파지모델의 한계점**
> GraspNet은 같은 위치·같은 병에서도 시도마다 다른 파지 자세를 생성했습니다. 현재 사용하는 VLA의 기본 추론은 이전에 예측한 청크를 직접 이어받지 않고, 관측과 로봇 상태를 바탕으로 다음 청크를 새로 생성합니다. 따라서 같은 조건에서 여러 파지 방식이 섞인 데이터보다, 일관된 파지 전략을 보여주는 데이터가 동작의 연속성을 학습하는 데 더 유리할 수 있습니다.
>
> **3. 녹차병 한 종류에 한정된 검증**
> 수집과 평가 모두 녹차병 한 종류로 진행했습니다. 다음에는 물체 종류와 놓인 자세를 바꿔 적용 범위를 넓히려 합니다.
>
> **4. 직선 이동에 기반한 파지 동작**
> 기존 Cyclo Control의 MoveL을 사용해 로봇 끝단이 직선 경로를 따르도록 했습니다. 물체가 밀집하거나 장애물이 있는 환경에서는 충돌 없이 이동할 수 있도록 장애물 회피 경로 계획이 필요합니다.
>
> **5. 평활화 창 크기 비교**
> 현재 창 크기 9로 평가했으며, 창 크기 5·7과의 성공률·명령 jerk 비교는 아직 진행하지 않았습니다.
