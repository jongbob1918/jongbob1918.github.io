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

![위에서 내려다본 테이블 사진 위에 40개 위치별 성공 횟수를 5줄 × 8열 칸으로 겹친 두 개의 히트맵. 사진 아래쪽이 로봇이고, 칸은 테이블 가운데 앞쪽에 모여 있다. GraspNet 310/400은 로봇에서 가장 먼 줄 X=0.295m에서 양 끝 위치만 6·3·9회 성공하고 X=0.340m 줄 가운데가 0~6회다. CenterPose 319/400은 가장 먼 줄에서 왼쪽 끝 한 위치만 9회 성공하고 X=0.340m 줄은 한 위치를 빼고 모두 10회다. 로봇에 가까운 X=0.385m 이후 줄은 두 방식 모두 거의 10회다](../assets/images/ai-worker-grasp-success-grid.webp)

실패 171건 중 169건은 목표 자세에 맞는 팔 관절 각도를 구하는 역기구학(Inverse Kinematics) 단계에서 모두 실패한 사례입니다. 

두 방식에서 성공률이 갈린 위치를 시각화해보았습니다. 
1~4는 CenterPose만 모두 성공한 위치, 5~7은 GraspNet만 성공한 위치입니다.
분석 결과 ai worker의 팔의 안정적인 범위에는 centerpose가 성공률이 좋았고 애매한 범위는 centerpose가 아예못잡고 graspnet은 다양한 포즈에서 ik가 성공했습니다. 

![히트맵 1~7 위치를 한 행씩, 1~4는 왼쪽 묶음·5~7은 오른쪽 묶음에 배치하고, 각 묶음을 CenterPose와 GraspNet으로 나누고 각각 그리퍼 뒤(로봇 쪽) 정면 45°와 사선의 두 시점으로 본 파지 자세. 병 원통에 그리퍼를 두꺼운 선으로, 다가오는 방향을 가는 선으로 그렸다. CenterPose의 수평 자세는 1~4에서 초록, 5~7에서 빨강이다. GraspNet은 3을 빼고 아래로 기운 자세만 초록이고 나머지 두 자세는 빨강이며, 3은 세 자세 모두 빨강이다](../assets/images/ai-worker-grasp-direction-reach.webp)


#### 3. 장단점

#### GraspNet 분석
모델이 출력한 후보 중 클릭 지점 10cm 안에 있는 후보를 대상으로, 로봇 정면과의 각도 차이와 클릭 지점까지의 거리를 감점해 선택했습니다.

이 기준으로 수집했을 때도 같은 병 위치에서 파지 자세가 달라졌습니다. GraspNet은 입력 점군을 무작위로 샘플링하며, 이번 수집에서는 반복마다 다른 시드를 사용했습니다.

![5×8 병 배치의 위치·방향 편차를 두 모델에 동일한 색상 범위로 표시한다. 회색은 성공 2회 미만이며, A는 방향 편차가 중앙값에 가장 가까운 p30, B는 최대인 p38이다](../assets/images/ai-worker-grasp-consistency.webp)

<video controls autoplay muted loop playsinline preload="metadata" poster="../assets/images/ai-worker-grasp-consistency-rotation.webp" aria-label="A와 B 위치에서 두 모델이 성공한 10회의 파지 목표 자세. 네 장면의 시점이 함께 360도 회전하며, 목표 자세는 고정되어 있다. 주황은 CenterPose, 파랑은 GraspNet이고 병은 크기 비교용 도형이다"><source src="../assets/videos/ai-worker-grasp-consistency-rotation.mp4" type="video/mp4"></video>

#### CenterPose 분석
**1. 서 있는 병인데 추정 자세가 기울어 나옴**
CenterPose가 추정한 자세는 카메라에서 멀수록 더 기울었습니다.


![두 위치를 한 행씩, 왼쪽 머리 카메라 영상과 오른쪽 컬러 포인트클라우드에 CenterPose 추정 박스와 자세 축을 겹쳤다. 가운데 앞 줄(카메라 0.62m)은 영상에서 박스가 병에 맞고 기울기 7.9°이며, 포인트클라우드에서는 박스가 병보다 조금 위에 떠 있다. 가장 먼 줄 끝(0.79m)은 영상에서 박스가 35.7° 기울었고, 포인트클라우드에서는 박스가 병에서 크게 떨어진 공중에 떠 있다](../assets/images/ai-worker-centerpose-camera-cloud.webp)


**뎁스 보정** : 자세도 고정된 자세가 잡기 좋은 자세로 안놓입니다. 그래서 위치는 depth로 보정하고, 그리퍼 방향은 추정 회전 대신 로봇베이스자세에 맞춘 고정 자세를 썼습니다.

![위 그림과 같은 두 위치에 보정 전 PnP 박스를 회색 점선, 보정 후 박스를 주황 실선으로 겹쳤다. 보정 후 박스는 depth로 다시 잡은 위치에 로봇 베이스 축에 맞춰 똑바로 서 있고, 빨강·초록·파랑 축은 고정 그리퍼 자세다. 포인트클라우드에서 공중에 떠 기울어 있던 회색 박스와 달리 주황 박스는 테이블 위 병 표면 바로 뒤에 선다. 병 중심과의 수평 거리는 가운데 앞 줄에서 3.7cm에서 0.5cm로, 가장 먼 줄 끝에서 18.3cm에서 2.6cm로 줄었다](../assets/images/ai-worker-centerpose-corrected.webp)



 
**2. 병 전용 모델이라 서 있는 원통형 밖의 물체는 자세를 맞추지 못함.** 
CenterPose모델은 오브젝트마다 따로 모델을 학습합니다. 지금 사용한 모델은 병 카테고리로 학습된 모델을 사용하고있습니다. 다른 물체나 일반화되게 사용하기에는 매번 비슷한 물체로 학습된 모델로 변경해주거나, 같은 모델을 정확도가 낮게 사용해야합니다.  


<병 카데고리 모델로 다른 물체를 테스트 시각화>
각 물체에 따른 자세가 대부분 기울어져있고 자세축도 로봇과 정면이지 않아 파지수집이 정확성이 떨어진다는 판단이 들었습니다.

![같은 테이블 자리에 물체만 바꾼 여덟 장면을 네 장씩 두 묶음으로 배치했다. 묶음마다 위 줄은 머리 카메라 확대 화면에 CenterPose 키포인트 박스를, 아래 줄은 같은 키포인트를 물체별 실제 크기로 PnP한 위치·회전 그대로의 3D 박스를 포인트클라우드 위에 겹쳤다. 빨강·초록·파랑 선은 추정 자세의 x축·세로축·z축이다. 서 있는 녹차병 0.84·7°, 커피캔 0.88·3°, 머그컵 0.74·7°는 박스가 물체와 같은 방향으로 서 있다. 땅콩 봉지 0.37·25°, 군밤 봉지 0.44·21°는 박스가 기울고, 젤리 봉지는 0.23·26°로 임계값 미만이다. 흰 그릇 0.62·66°는 박스가 그릇 위 공중에 기울어 뜨고, 누운 녹차병 0.01·83°의 점선 박스는 테이블 아래로 들어가 있다](../assets/images/ai-worker-centerpose-objects.webp)

더 정확한 성능 비교를 위해 각각 두가지 데이터를 vla모델을 학습시켜 정확도 테스트를 진행하였습니다.





### Model Train

Dataset : GraspNet 시연 310개, CenterPose 시연 319개 각각
Model : Nvidia GR00T N1.7 projector + diffusion action head fine turning
Train GPU  : Nvidia RTX 5090

문제상황 :  모델 파인튜닝시 GPU 메모리 부족현상 발생(Out of Memory, OOM) 
수정사항 : VLM 백본을 기본 fp32 -> 16비트(BF16)로프리징, 학습 시 AdamW -> fused AdamW를 적용

배치 크기 8 
학습률 0.0001
Step 150,000

![GraspNet 시연 310개와 CenterPose 시연 319개로 학습한 GR00T N1.7의 손실 곡선. 150,000스텝까지 두 정책의 손실이 감소하며, 세로축은 로그 스케일이고 각 점은 1,000스텝 구간 평균이다](../assets/images/ai-worker-training-loss.webp)

### Inference
**기존 cyclo intelligence inference pipeline**

청크는 모델이 한 번의 추론으로 예측한 연속 동작 묶음입니다. 이번 평가에서는 이전 청크를 실행하는 동안 다음 청크를 예측하는 비동기 방식으로 동작했습니다.

![GR00T 추론 흐름. GR00T N1.7(VLA)이 작업 지시와 관측값을 받아 15 Hz 간격의 관절 명령 16개를 한 청크로 예측한다. 파란 점선의 제어 루프가 L2 정렬로 접합 지점을 찾고, 100 Hz로 선형 보간한 뒤, 첫 0.2초를 선형 블렌딩한다. 결과 관절 명령은 100 Hz로 ROS 2를 거쳐 Isaac Lab의 AI Worker에 전달된다](../assets/images/ai-worker-inference-setup.webp)

#### 상세 작동방식
**L2 정렬**
각 점은 청크 안의 한 시점에 실행할 관절 명령입니다. 새 청크를 처음부터 쓰지 않고, 이전 청크의 마지막 명령과 관절값이 가장 가까운 스텝을 찾아 그다음부터 연결합니다

![시간순 명령 16개 중 이전 마지막 명령과 L2 거리가 가장 작은 6번을 찾고, 앞부분을 건너뛴 뒤 7번부터 연결하는 두 장면](../assets/images/ai-worker-chunk-alignment.webp)

**선형 보간 작동방식**
15 Hz 명령 사이(약 66.7 ms)를 선형 보간해, 로봇에 100 Hz(10 ms 간격)로 보냅니다.

![15 Hz 선형 보간 설명용 예시. 66.7 ms 동안 20도에서 30도로 변하는 두 명령 사이에 10 ms 간격의 값을 초록 점으로 채운다](../assets/images/ai-worker-chunk-interpolation.webp)

**청크 경계의 선형 블렌딩**
청크가 바뀔 때마다 처음 0.2초 동안 이전 마지막 명령과 보간한 새 명령을 가중 평균합니다.

![설명용 관절 명령 시간 그래프. 이전 청크의 마지막 값에서 파란 출력선이 출발해 초록 점선의 새 명령으로 합류하며, 청크 경계 뒤 0.2초가 강조되어 있다](../assets/images/ai-worker-chunk-blending.webp)

## Results and Analysis

### Sim-to-Sim VLA

| Training data | Policy     | Success rate   |
| ------------- | ---------- | -------------- |
| GraspNet      | GR00T N1.7 | 88/120 (73.3%) |
| CenterPose    | GR00T N1.7 | 95/120 (79.2%) |


![같은 테이블 배경 위 GraspNet과 CenterPose 정책의 위치별 파지·복귀 성공 횟수. 평활화 OFF·100 Hz에서 40개 위치를 각각 3회 평가했으며 GraspNet은 88/120, CenterPose는 95/120이다. 로봇은 그림 아래에 있고 먼 줄의 성공 횟수는 각각 7/24와 8/24이다](../assets/images/ai-worker-policy-return-grid.webp)


##### 파지 시도 중 발생한 떨림

GraspNet 정책의 재평가에서 물체에 접근하고 파지를 시도하는 동안 떨림이 나타났습니다. 아래 영상은 실패한 시도 구간입니다.

<video controls autoplay muted loop playsinline preload="metadata" poster="../assets/images/ai-worker-grasp-failures-quad.webp" aria-label="GraspNet 재평가 실패 영상 네 개의 접근과 파지 시도 구간을 정상 속도로 동시에 보여주는 7초 영상. 왼쪽 위부터 p00 3회차, p06 1회차, p07 3회차, p22 2회차"><source src="../assets/videos/ai-worker-grasp-failures-quad.mp4" type="video/mp4"></video>

##### 청크 내부의 관절 명령 분석

떨림의 원인을 살펴보기 위해, 같은 GraspNet 정책의 별도 실행 로그에서 모델이 예측한 관절 명령을 시각화했습니다. 아래는 12월 5일 실행의 268번째 청크에서 오른팔 4번 관절을 추출한 것입니다. 이 실행은 명령 30 Hz·제어 100 Hz 조건으로, 위 실패 영상의 15 Hz 평가와는 다릅니다.

16개 명령은 전체적으로 관절 각도가 증가하는 방향이지만, 중간에 감소하는 구간이 반복됩니다. 이런 청크 내부의 변화를 확인할 수 있으나, 이 예시만으로 위 영상의 떨림 원인을 확정할 수는 없습니다.

![별도 GraspNet 실행의 오른팔 4번 관절 원본 청크. 16개 예측 명령이 약 −102도에서 −96도로 증가하면서 중간중간 감소하는 모습을 보여준다](../assets/images/ai-worker-chunk-raw.png)

##### 청크 내부 명령 평활화

청크 안의 관절 명령 변화를 완만하게 만들기 위해 Savitzky–Golay 필터를 적용했습니다. 한 관절의 예측 명령을 qᵢ라 하면, 청크 내부의 i번째 명령을 중심으로 앞뒤 4개씩 총 9개 명령에 가장 잘 맞는 2차 다항식을 구합니다. 아래 k는 중심에서 떨어진 명령 순서이고, aᵢ·bᵢ·cᵢ는 근사 다항식의 계수입니다.

$$
(a_i,b_i,c_i)=\mathop{\mathrm{arg\,min}}\limits_{a,b,c}\;\sum_{k=-4}^{4}\left[q_{i+k}-(a+bk+ck^2)\right]^2
$$

중심 k = 0에서의 다항식 값으로 원래 명령을 바꿉니다.

$$
\widetilde q_i=a_i
$$

청크 양 끝의 4개 명령은 각각 처음·마지막 9개 명령에 맞춘 다항식을 해당 위치에서 평가합니다(`mode="interp"`). 그리퍼 개폐 명령은 그대로 두며, 청크가 9개 명령보다 짧으면 필터를 적용하지 않습니다.

이 평활화는 **15 Hz로 예측한 청크 → 평활화 → L2 정렬 → 100 Hz 보간 → 청크 간 블렌딩** 순서로 적용합니다.

##### 같은 청크의 평활화 전후 비교

위 원본 청크에 같은 필터를 재적용해 비교했습니다. 회색은 원본, 초록색은 처리 결과이며 두 그래프의 축 범위는 같습니다. 중간중간 되돌아가던 명령 변화가 완만해집니다. 이는 저장된 명령의 처리 전후 비교이며, 실제 로봇의 움직임을 측정한 결과는 아닙니다. 서로 다른 청크의 연결까지 보장하지도 않습니다.

![동일한 오른팔 4번 관절 청크의 원본과 Savitzky–Golay 처리 결과. 회색 원본의 국소적인 증가·감소가 초록색 처리 결과에서 완만해진다](../assets/images/ai-worker-chunk-smoothed.png)

##### 평활화 적용 후 파지·복귀 평가

같은 40개 위치에서 위치당 3회씩 평가했습니다. 정책 명령 15 Hz와 제어 100 Hz를 유지하고 청크 평활화 적용 전후의 파지·복귀 성공 횟수를 비교했습니다.

| 학습 데이터     |        평활화 OFF |         평활화 ON |  성공률 차이 |
| ---------- | -------------: | -------------: | ------: |
| GraspNet   | 88/120 (73.3%) | 98/120 (81.7%) |  +8.3%p |
| CenterPose | 95/120 (79.2%) | 95/120 (79.2%) |   0.0%p |

GraspNet은 성공 횟수가 10회 늘었고 CenterPose는 같았습니다. 떨림의 감소량은 별도로 측정하지 않았으므로, 이 결과는 파지·복귀 성공률의 변화로 해석했습니다. 아래는 평활화 적용 후의 위치별 성공 횟수입니다.

![100 Hz·청크 평활화 ON에서 위치별 파지·복귀 성공 횟수. 왼쪽 GraspNet은 98/120, 오른쪽 CenterPose는 95/120이다. 각 칸은 3회 중 성공 횟수이고 로봇은 아래쪽에 있다](../assets/images/ai-worker-savgol-100hz.webp)

### Sim-to-Real Transfer
 실물 AI Worker로 테스트를 진행할 예정입니다.



## Conclusions and Next Steps

**1. 클릭 위치에 영향을 받는 대상 선택**
GraspNet은 클릭 지점 주변에서 파지 후보를 찾으므로, 같은 물체라도 사람이 클릭한 위치에 따라 결과가 달라질 수 있습니다. 좀더 강건한 기법을 추가할려고합니다.

**2. 파지모델의 한계점**
GraspNet은 같은 위치·같은 병에서도 시도마다 다른 파지 자세를 생성했습니다. 현재 사용하는 VLA의 기본 추론은 이전에 예측한 청크를 직접 이어받지 않고, 관측과 로봇 상태를 바탕으로 다음 청크를 새로 생성합니다. 따라서 같은 조건에서 여러 파지 방식이 섞인 데이터보다, 일관된 파지 전략을 보여주는 데이터가 동작의 연속성을 학습하는 데 더 유리할 수 있습니다.

**3. 녹차병 한 종류에 한정된 검증**
수집과 평가 모두 녹차병 한 종류로 진행했습니다. 다음에는 물체 종류와 놓인 자세를 바꿔 적용 범위를 넓히려 합니다.

**4. 직선 이동에 기반한 파지 동작**
기존 Cyclo Control의 MoveL을 사용해 로봇 끝단이 직선 경로를 따르도록 했습니다. 물체가 밀집하거나 장애물이 있는 환경에서는 충돌 없이 이동할 수 있도록 장애물 회피 경로 계획이 필요합니다.
