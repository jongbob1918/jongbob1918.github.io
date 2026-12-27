---
title: 9. Convolutional Neural Network (CNN)
slug: deep-learning/convolutional-neural-network
description: CNN의 국소 연결과 위치별 특징 추출을 정리합니다.
publishedAt: 2026-10-24
tags:
  - Deep learning
draft: false
featured: false
---

## 1. CNN이란?

합성곱 신경망(CNN)은 작은 필터를 이미지의 여러 위치에 적용해 특징을 찾는 신경망입니다.
CNN은 사진 속 얼굴을 인식하거나, 도로 영상에서 보행자를 찾거나, 로봇이 집을 물체의 위치를 파악하는 데 쓰입니다.

<figure>
<img src="../../../../public/images/notes/cnn/road-detection.webp" alt="도로 왼쪽의 승용차, 횡단보도를 건너는 보행자, 오른쪽의 시속 30km 제한 표지판을 각각 상자와 이름으로 표시한 객체 탐지 예시" width="800" height="450" />
<figcaption>CNN을 활용한 객체 탐지 예시</figcaption>
</figure>


이미지를 분류할 때 왜 CNN을 사용할까요?
다층 퍼셉트론(MLP)의 완전연결층에 이미지를 입력하면 어떤 한계가 있을까요?
이 두 질문에 답하려면 먼저 컴퓨터가 이미지를 어떻게 숫자로 표현하는지 알아야 합니다.

### 이미지는 픽셀 값으로 이루어진 행렬입니다

RGB 이미지에서는 픽셀 하나의 색을 빨강(R), 초록(G), 파랑(B) 세 값으로 나타냅니다.
각 픽셀의 자리에 빨강 값만 적으면 빨강 채널이 됩니다.
초록과 파랑도 이렇게 나누면 RGB 이미지 한 장을 행렬 세 개로 표현할 수 있습니다.
회색조 이미지는 밝기만 나타내므로 채널이 하나입니다.
픽셀당 8비트를 쓰면 밝기값은 0(검은색)부터 255(흰색)까지입니다.

<img src="../../../../public/images/notes/cnn/pixel-values.gif" alt="고양이 사진 전체가 24×24 회색조 이미지로 바뀌고, 576개 픽셀이 각자의 위치에서 0부터 255 사이의 밝기값으로 바뀌어 행렬을 이룹니다." width="800" height="432" loading="lazy" />

## 2. 이미지 분류에서 FC Layer의 한계

### FC Layer의 이미지 입력 방식

먼저 MLP가 완전연결층(Fully Connected Layer, FC Layer)을 이용해 이미지를 분류하는 과정을 살펴봅시다.
예시로 위의 $24 \times 24$ 회색조 고양이 사진을 사용합니다.
각 행의 픽셀값을 위에서부터 한 줄로 이어 붙여(Flatten) 완전연결층에 입력합니다.
각 은닉 노드는 576개의 픽셀값에 독립적인 가중치를 하나씩 곱합니다.

<figure class="motion-figure">
<video width="800" height="432" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/mlp-input.webp" aria-label="24×24 흑백 고양이 사진을 한 줄로 펼쳐 세로로 돌립니다. 첫 네 픽셀과 마지막 네 픽셀을 밝기값 1, 0, 9, 20, …, 75, 85, 65, 55로 표시합니다. 숫자들이 각 입력 노드로 동시에 이동한 뒤 은닉층과의 연결선이 나타납니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/mlp-input.mp4" type="video/mp4" />
</video>
</figure>

### 한계 1 : 주변 픽셀 간의 관계를 학습하기 어려운 구조

픽셀 하나의 밝기만 보고 그 자리가 고양이 귀 끝인지 알 수 있을까요?
주변 픽셀과 함께 봐야 밝기가 어떻게 달라지고 어떤 윤곽이 나타나는지 알 수 있습니다.
그런데 완전연결층에서는 귀 끝의 두 픽셀 A, B도 멀리 떨어진 배경 픽셀 C도 모든 은닉 노드에 연결됩니다.
연결 구조만으로는 A와 B가 서로 가깝다는 걸 알 수 없습니다.

<img src="../../../../public/images/notes/cnn/fc-connectivity.webp" alt="고양이 귀 끝에서 서로 붙어 있는 두 픽셀 A, B와 멀리 떨어진 배경 픽셀 C를 골라 표시했습니다. 세 입력 모두 오른쪽의 은닉 노드 네 개에 각각 연결됩니다." width="800" height="432" loading="lazy" />


따라서 MLP는 어떤 픽셀을 함께 봐야 하는지까지 학습해야 하므로, 귀의 윤곽 같은 지역적인 특징을 학습하는 데 비효율적일 수 있습니다.

### 한계 2 :이미지 크기에 따른 파라미터 수 급증

완전연결층에서는 은닉 노드 수가 같아도 입력 픽셀 수에 비례해 가중치 수도 늘어납니다.

<img src="../../../../public/images/notes/cnn/fc-weights.webp" alt="은닉 노드가 100개일 때 28×28 흑백 이미지는 입력값 784개에 가중치 78,400개, 56×56 흑백 이미지는 입력값 3,136개에 가중치 313,600개가 필요합니다." width="800" height="460" loading="lazy" />

가중치가 많아지면 다음과 같은 문제가 생길 수 있습니다.

- 연산량 증가
- 메모리 사용량 증가
- 학습 시간 증가
- 과적합(Overfitting) 가능성 증가

### 한계 3 : 위치 불변성(Translation Invariance) 학습의 어려움

고양이가 사진 속 어디에 있든 고양이로 분류하는 성질을 **위치 불변성**이라고 합니다.
완전연결층의 한 은닉 노드가 고양이 귀의 모양을 학습했다고 해 봅시다.
사진을 오른쪽으로 옮기면 귀 끝의 픽셀값에 곱하는 가중치는 어떻게 달라질까요?

<figure class="motion-figure">
<video width="800" height="432" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/ear-position.webp" aria-label="24×24 격자에서 고양이 사진을 오른쪽으로 12칸 옮깁니다. 귀 끝이 9번에서 21번으로 이동하면 같은 은닉 노드에서 귀 끝의 픽셀값에 곱하는 가중치가 w₉에서 w₂₁로 바뀝니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/ear-position.mp4" type="video/mp4" />
</video>
</figure>

귀 끝이 9번에서 21번으로 옮겨가면 같은 은닉 노드에서도 $w_9$ 대신 $w_{21}$이 곱해집니다.
MLP는 픽셀의 위치마다 독립적인 가중치를 사용하므로 원래 위치에서 학습한 가중치를 다른 위치에서 그대로 활용하기 어렵습니다.

그렇다면 CNN은 고양이의 위치가 달라져도 어떻게 같은 귀 모양을 찾을까요?
원래 사진과 오른쪽으로 옮긴 사진에 같은 $3 \times 3$ 필터를 적용해 봅시다.

<figure class="motion-figure">
<video width="800" height="640" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/mlp-cnn.webp" aria-label="위쪽 MLP에서는 576개 입력이 한 은닉 노드에 연결됩니다. 고양이 귀 끝의 밝기값 91이 9번에서 21번으로 옮겨가도 9번에는 항상 w₉, 21번에는 항상 w₂₁이 곱해집니다. 아래쪽 CNN에서는 같은 3×3 필터의 위쪽 가운데 칸에 귀 끝이 오면 두 위치 모두 k₂가 곱해집니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/mlp-cnn.mp4" type="video/mp4" />
</video>
</figure>

CNN은 $3 \times 3$ 필터를 이미지 전체에 옮겨 가며 같은 가중치를 사용합니다.
따라서 고양이의 위치가 달라져도 기존에 학습한 가중치로 같은 귀 모양을 찾을 수 있습니다.

이처럼 여러 위치에서 같은 가중치를 사용하는 것을 **가중치 공유**(Weight Sharing)라고 합니다.

## 3. CNN의 구성

손글씨 숫자 분류를 위해 개발된 초기 CNN 아키텍처인 [LeNet-5](https://doi.org/10.1109/5.726791)를 예로 들어 봅시다.

cnn이 이미지를 인식하는 과정은 **특징 추출**과 **분류**로 나눠 동작합니다.

<img src="../../../../public/images/notes/cnn/lenet-5.svg" alt="LeNet-5는 32×32 손글씨 이미지에서 합성곱과 서브샘플링을 두 차례 반복한 뒤 합성곱층 C5와 완전연결층 F6을 거쳐 숫자 10개에 대한 결과를 출력합니다." width="800" height="224" />

**특징 추출**에는 두 종류의 층이 쓰입니다.

- **합성곱층**(Convolutional Layer)인 C1, C3, C5는 획의 방향이나 곡선 같은 특징을 찾습니다.
- **풀링층**(Pooling Layer) 역할을 하는 S2, S4는 이웃한 값들을 묶어 특징 맵의 크기를 줄입니다.

**분류** 단계에서는 **완전연결층**(Fully Connected Layer)인 F6이 앞에서 찾은 특징들을 조합합니다.
출력층은 이 조합을 0부터 9까지 각 숫자의 기준 패턴과 비교해 가장 가까운 숫자를 고릅니다.

## 4. 특징 추출

### Convolutional Layer

이미지 전체를 한 번에 보는 대신, 작은 영역을 살펴보면서 특징을 찾아낼 수는 없을까요?

합성곱층은 작은 창을 왼쪽에서 오른쪽으로 옮기고, 한 줄이 끝나면 아래로 내려가 같은 과정을 반복합니다.
이때 창 안에서 특정 패턴을 찾는 데 쓰는 가중치 행렬을 **필터(Filter)** 또는 **커널(Kernel)**이라고 합니다.

<img src="../../../../public/images/notes/cnn/filter-window.svg" alt="왼쪽 회색 5×5 입력 행렬의 왼쪽 위 아홉 칸이 오른쪽 초록색 3×3 필터의 같은 위치에 있는 가중치와 점선으로 연결됩니다. 필터의 각 행은 −1, 0, 1입니다." width="720" height="360" loading="lazy" />

$5 \times 5$ 행렬에 $3 \times 3$ 필터를 적용하는 **합성곱(Convolution)** 계산 과정을 보겠습니다.

<figure class="motion-figure">
<video width="800" height="480" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/convolution.webp" aria-label="5×5 입력과 3×3 필터에서 점선으로 연결된 값끼리 곱합니다. 각 행의 합 2, 1, 1을 더한 4가 특징 맵의 왼쪽 위 칸으로 이동합니다. 필터를 한 칸씩 옮겨 3×3 특징 맵을 완성합니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/convolution.mp4" type="video/mp4" />
</video>
</figure>

이렇게 각 위치에서 계산한 값을 그 위치에 맞춰 배열한 결과가 **특징 맵(Feature Map)** 입니다.

<figure class="motion-figure">
<video width="800" height="380" data-play-on-view muted playsinline controls poster="../../../../public/images/notes/cnn/feature-scan.webp" aria-label="가운데 필터가 고양이 사진의 왼쪽 위로 이동해 왼쪽에서 오른쪽으로 훑습니다. 필터는 확대하고 여러 행을 묶어 보여 줍니다. 오른쪽 특징 맵이 채워지며 귀와 눈 주변의 세로 경계가 밝게 나타납니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/feature-scan.mp4" type="video/mp4" />
</video>
</figure>



같은 고양이 사진에 서로 다른 필터를 적용하면 어떤 특징이 두드러질까요?




<table class="filter-examples">
<thead><tr><th scope="col">필터</th><th scope="col">특징</th><th scope="col">적용 결과</th></tr></thead>
<tbody>
<tr>
<th scope="row">Vertical Edge Filter</th>
<td>좌우 밝기 차이가 큰 수직 경계선</td>
<td><img src="../../../../public/images/notes/cnn/filter-vertical.webp" alt="고양이 얼굴 양옆의 세로 윤곽이 밝게 나타난 결과" width="142" height="142" loading="lazy" /></td>
</tr>
<tr>
<th scope="row">Horizontal Edge Filter</th>
<td>위아래 밝기 차이가 큰 수평 경계선</td>
<td><img src="../../../../public/images/notes/cnn/filter-horizontal.webp" alt="고양이 눈과 턱 주변의 가로 윤곽이 밝게 나타난 결과" width="142" height="142" loading="lazy" /></td>
</tr>
<tr>
<th scope="row">Diagonal Edge Filter</th>
<td>왼쪽 아래에서 오른쪽 위로 뻗은 대각선 경계선</td>
<td><img src="../../../../public/images/notes/cnn/filter-diagonal.webp" alt="고양이 귀와 얼굴에서 비스듬한 윤곽이 밝게 나타난 결과" width="142" height="142" loading="lazy" /></td>
</tr>
<tr>
<th scope="row">Blur Filter</th>
<td>아홉 픽셀의 밝기를 평균 내 잔무늬를 흐리게 표현</td>
<td><img src="../../../../public/images/notes/cnn/filter-blur.webp" alt="주변 밝기를 평균 내 고양이의 털과 수염이 흐려진 결과" width="142" height="142" loading="lazy" /></td>
</tr>
</tbody>
</table>


앞에서는 필터의 가중치를 직접 정했습니다.
그렇다면 고양이와 강아지를 구분할 때도 사람이 가중치를 하나씩 정해야 할까요?
보통 필터의 크기와 개수는 직접 정하고, **가중치**는 학습을 통해 구합니다.
분류 결과를 정답과 비교해 손실을 계산하고, 역전파로 구한 기울기를 이용해 가중치를 조정합니다.


합성곱으로 얻은 특징 맵에 활성화 함수 **ReLU**를 적용하면 어떻게 될까요?  ReLU는 음수를 `0`으로 바꾸고, 양수는 그대로 둡니다. 예를 들어 앞에서 구한 특징 맵의 첫 행 $[4, -3, 0]$은 $[4, 0, 0]$이 됩니다. 
이렇게 음수를 과감히 버리는 이유는 **"이 특징이 없다(혹은 반대다)"는 신호를 깔끔하게 지우고, 정말 찾고 싶은 특징(양수)만 강조**하기 위해서입니다. 동시에 비선형성을 추가해 주어, 층을 깊게 쌓아도 복잡한 패턴을 배울 수 있게 만들어 줍니다.

#### Padding과 Stride
앞에서 $5 \times 5$ 입력에 $3 \times 3$ 필터를 한 칸씩 옮겨 가며 합성곱을 하니 특징 맵이 입력보다 작아졌습니다.
이 방식으로 합성곱을 반복하면 어떤 문제가 생길까요?

**첫째, 특징 맵이 점점 작아집니다.**
필터가 입력 안에 들어가야 하므로 합성곱을 할 때마다 가로와 세로가 두 칸씩 줄어듭니다.
두 층만 거쳐도 한 칸만 남아 다음 층에서는 $3 \times 3$ 필터를 더 이상 적용할 수 없습니다.

<figure class="motion-figure">
<video width="760" height="300" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/shrink.webp" aria-label="5×5 입력에서 3×3 필터를 한 칸씩 옮길 때마다 특징 맵이 한 칸씩 채워집니다. 첫 합성곱에서는 3×3, 두 번째 합성곱에서는 1×1이 됩니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/shrink.mp4" type="video/mp4" />
</video>
</figure>

**둘째, 가장자리의 특징을 충분히 추출하기 어렵습니다.**

중앙 픽셀은 아홉 번, 모서리 픽셀은 한 번만 필터에 포함됩니다.
그만큼 가장자리 픽셀의 정보가 특징 맵에 반영될 기회가 적습니다.

<img src="../../../../public/images/notes/cnn/filter-coverage.svg" alt="왼쪽은 5×5 입력 위에 3×3 필터를 놓는 아홉 가지 경우입니다. 왼쪽 위 모서리(노란 점)는 한 번, 중앙(초록 점)은 아홉 번 모두 필터에 포함됩니다. 오른쪽은 픽셀별로 덮인 횟수입니다." width="760" height="380" loading="lazy" />



이 두 문제를 줄이기 위해 입력 가장자리에 칸을 덧붙입니다.
이를 **패딩**(Padding)이라고 합니다.

<img src="../../../../public/images/notes/cnn/padding-comparison.svg" alt="노란 테두리는 초록색 3×3 필터가 처음 덮는 영역입니다. 5×5 입력에서 필터를 한 칸씩 옮기면 패딩이 없을 때는 3×3, 둘레에 0을 한 줄 채우면 5×5 특징 맵이 나옵니다." width="760" height="436" loading="lazy" />

그렇다면 특징 맵의 크기를 의도적으로 줄이려면 어떻게 해야 할까요?

필터를 한 번에 옮기는 간격을 **스트라이드**(Stride)라고 합니다.

<figure class="motion-figure">
<video width="760" height="546" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/padding-stride.webp" aria-label="두 5×5 입력 모두 둘레에 0을 한 줄 채웠습니다. 3×3 필터를 한 칸씩 옮기면 5×5 특징 맵이, 두 칸씩 옮기면 3×3 특징 맵이 만들어집니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/padding-stride.mp4" type="video/mp4" />
</video>
</figure>

#### Multi-channel Input

앞에서 흑백으로 바꿔 쓰던 고양이 사진을 이번에는 RGB 그대로 사용해 봅시다.
빨강, 초록, 파랑 세 채널에 $3 \times 3$ 필터 하나를 적용하면 출력도 3채널일까요?

그림의 $3 \times 3,\ 1$은 순서대로 **커널 크기와 필터 개수**를 나타냅니다.

일반적인 합성곱층에서는 **필터의 깊이가 입력 채널 수와 같습니다.**
RGB 입력은 채널이 3개이므로 필터 하나의 크기는 $3 \times 3 \times 3$입니다.

한 위치에서 세 채널의 값 27개에 각각 가중치를 곱해 모두 더하고 편향을 더하면 값이 하나 나옵니다.
이렇게 사진 전체를 훑으면 특징 맵이 한 장 만들어지므로 **출력은 1채널**입니다.

<figure class="motion-figure">
<video width="760" height="500" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/rgb-convolution.webp" aria-label="노란 선이 고양이 사진의 R, G, B 채널에서 같은 위치의 3×3 영역을 필터의 해당 채널과 연결합니다. 입력값 27개에 각각 가중치를 곱해 모두 더한 값으로 특징 맵 한 칸을 채웁니다. 반응의 절댓값이 클수록 밝게 표시합니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/rgb-convolution.mp4" type="video/mp4" />
</video>
</figure>

#### Multiple Filters

커널 크기는 그대로 두고 필터를 세 개로 늘리면 표기는 $3 \times 3,\ 3$이 됩니다.

필터 하나가 입력 세 채널을 모두 훑어 특징 맵 한 장을 만듭니다.
필터가 세 개이면 특징 맵도 세 장이므로 **출력은 3채널**입니다.

이처럼 **입력 채널 수는 필터의 깊이**를, **필터 개수는 출력 채널 수**를 결정합니다.

<figure class="motion-figure">
<video width="760" height="592" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/filter-maps.webp" aria-label="노란 선이 R, G, B 세 채널에서 같은 위치를 함께 훑습니다. 각 필터는 세 채널의 값을 모두 사용해 특징 맵 한 장을 만듭니다. 계산값의 절댓값이 클수록 밝게 표시합니다. 완성된 142×142 특징 맵 세 장을 쌓으면 3채널 출력이 됩니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/filter-maps.mp4" type="video/mp4" />
</video>
</figure>

#### 1×1 Convolution

$1 \times 1$ 필터는 한 번에 한 칸만 보는데, 어떻게 새로운 특징을 만들 수 있을까요?

고양이 사진에서 얻은 네 채널이 차례로 수평선, 수직선, 곡선, 털의 질감에 반응한다고 가정해 봅시다.
입력이 4채널이므로 $1 \times 1$ 필터 하나의 크기는 $1 \times 1 \times 4$입니다.

가중치를 $[0, 0, 1, 1]$, 편향을 0으로 정해 봅시다.
그러면 같은 위치에서 곡선과 털의 질감에 반응하는 두 채널의 값만 더해집니다.
이렇게 $1 \times 1$ 합성곱은 **같은 위치의 여러 채널을 조합해 새로운 특징 맵을 만듭니다.**
어떤 채널을 얼마나 반영할지는 학습을 통해 정해집니다.

$3 \times 3$ 필터도 여러 채널을 조합할 수 있는데, 왜 $1 \times 1$ 필터를 먼저 쓸까요?

256채널 입력에 $1 \times 1$ 필터 64개를 한 칸씩 옮기면 가로와 세로 크기는 그대로 두고 **채널 수만 64개로 줄일 수 있습니다.**
그러면 다음 $3 \times 3$ 필터의 깊이도 256에서 64로 줄어듭니다.

채널을 줄이기 전과 후에 각각 $3 \times 3$ 필터 256개를 적용하면 계산량이 얼마나 달라질까요?
각 층에서 한 위치에 필요한 곱셈 횟수는 **필터 하나의 가중치 수 × 필터 개수**입니다.

| 위치당 곱셈 횟수 | 256채널 유지 | 64채널로 축소 |
| --- | ---: | ---: |
| $1 \times 1,\ 64$ | — | 16,384회 |
| $3 \times 3,\ 256$ | 589,824회 | 147,456회 |
| **합계** | **589,824회** | **163,840회** |

각 층에서 가로와 세로 크기를 유지하면 채널을 줄이는 계산까지 포함해도 **전체 곱셈 횟수와 가중치 수가 약 72% 줄어듭니다.**

#### 수용 영역(Receptive Field)

$3 \times 3$ 크기의 작은 필터로 어떻게 고양이 귀처럼 큰 특징을 찾을 수 있을까요?

첫 번째 합성곱층에서 한 칸을 계산할 때는 원본 사진의 $3 \times 3$ 영역을 봅니다.
두 번째 층에서는 앞에서 계산한 특징 맵의 $3 \times 3$ 영역을 봅니다.
이 아홉 칸이 각각 원본의 어느 부분을 봤는지 거슬러 올라가면 전체 범위가 $5 \times 5$가 됩니다.

이렇게 출력 한 칸에 영향을 줄 수 있는 입력 범위를 **수용 영역**(receptive field)이라고 합니다.
$3 \times 3$ 필터를 한 칸씩 옮기는 합성곱층을 세 층 쌓고, 각 층에 패딩을 한 칸씩 넣어 크기를 유지했습니다.
각 층에서 예로 고른 노란 칸과 그 값을 계산하는 데 쓰인 이전 층의 $3 \times 3$ 영역을 점선으로 연결했습니다.

파란색은 마지막 층의 노란 칸에 영향을 주는 전체 영역입니다.
왼쪽으로 거슬러 올라가면 원본에서는 $7 \times 7$까지 넓어집니다.

<img src="../../../../public/images/notes/cnn/receptive-field.svg" alt="각 층의 노란 한 칸과 이전 층의 3×3 영역을 점선으로 이었습니다. 마지막 한 칸에 영향을 주는 파란 영역은 두 번째 층에서 3×3, 첫 번째 층에서 5×5, 입력에서 7×7입니다." width="640" height="234" loading="lazy" />

덕분에 앞쪽 층에서 찾은 짧은 경계들을 뒤쪽 층에서 조합해 귀처럼 더 큰 윤곽에 반응할 수 있습니다.

### Pooling Layer

LeNet-5에서 C1이 찾은 특징은 S2를 거치면서 어떻게 달라질까요?
S2는 각 특징 맵에서 $2 \times 2$ 영역의 합을 이용해 가로와 세로를 각각 28칸에서 14칸으로 줄입니다.
이렇게 주변 값을 하나로 요약하는 연산을 **풀링**(pooling)이라고 합니다.

고양이와 강아지를 구분할 때는 귀의 윤곽이 한 구역 안의 어느 칸에 나타났는지보다 얼마나 뚜렷하게 나타났는지가 더 중요할 수 있습니다.
이때는 구역마다 가장 큰 값만 남기는 **최대 풀링**(max pooling)을 써 봅시다.

같은 구역 안에서 6의 위치가 바뀌어도 결과는 같습니다.

<img src="../../../../public/images/notes/cnn/max-pooling.svg" alt="2×2 구역의 오른쪽 위와 아래에 있는 6과 3의 자리를 바꿔도 최대 풀링 결과는 6으로 같습니다." width="760" height="192" loading="lazy" />

이렇게 $2 \times 2$씩 겹치지 않게 묶으면 다음 층에서 처리할 값이 네 개에서 하나로 줄어듭니다.
대신 어느 칸에서 가장 강하게 반응했는지는 알 수 없습니다.

앞에서 합성곱에 사용한 $5 \times 5$ 입력에 최대 풀링을 적용해 봅시다.
패딩 없이 $2 \times 2$ 구역을 두 칸씩 옮기면 마지막 행과 열은 어느 구역에도 들어가지 않아 $2 \times 2$ 출력이 나옵니다.

<figure class="motion-figure">
<video width="760" height="360" autoplay muted loop playsinline controls poster="../../../../public/images/notes/cnn/max-pooling-scan.webp" aria-label="5×5 입력의 네 구역에서 최댓값을 골라 2×2 출력을 채웁니다. 왼쪽 아래 구역에는 최댓값 2가 두 개 있지만 하나만 출력합니다. 출력의 두 행은 모두 2, 3입니다.">
  <source media="(prefers-reduced-motion: no-preference)" src="../../../../public/images/notes/cnn/max-pooling-scan.mp4" type="video/mp4" />
</video>
</figure>

## 5. 분류

### Fully Connected Layer

2절에서는 완전연결층에 픽셀값을 직접 입력할 때의 한계를 살펴봤습니다.
그런데 왜 CNN에서는 분류할 때 다시 완전연결층을 사용할까요?

달라진 건 **완전연결층에 입력하는 값**입니다.
처음에는 픽셀의 밝기나 색을 입력했지만, 이제는 귀의 윤곽이나 코의 모양 같은 특징에 얼마나 강하게 반응했는지를 입력합니다.

고양이와 강아지를 분류하는 예시에서는 마지막 특징 맵들을 한 줄로 펼쳐 완전연결층에 넣습니다.
완전연결층은 이 값들을 서로 다른 가중치로 조합해 고양이와 강아지의 점수를 하나씩 계산합니다.
6편에서 본 softmax로 두 점수를 확률로 바꾸고, 확률이 높은 쪽을 고릅니다.

<img src="../../../../public/images/notes/cnn/fc-classification.svg" alt="두 2×2 특징 맵을 6, 2, 0, 4, 1, 3, 5, 0 순으로 펼칩니다. 여덟 값은 고양이와 강아지 점수에 모두 연결됩니다. 예시 점수 3과 1에 softmax를 적용하면 확률은 각각 약 88.1%와 11.9%입니다." width="760" height="432" loading="lazy" />
