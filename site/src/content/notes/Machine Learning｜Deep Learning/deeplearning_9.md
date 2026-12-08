---
title: 9. Convolutional Neural Network (CNN)
slug: deep-learning/convolutional-neural-network
description: CNN의 국소 연결과 위치별 특징 추출을 정리합니다.
publishedAt: 2026-10-24
tags:
  - Deep learning
draft: true
featured: false
---

## CNN이란?

CNN은 이웃한 픽셀을 함께 보며 이미지의 특징을 학습합니다. 고양이 사진에서는 귀의 윤곽이 그런 특징이 될 수 있습니다.

## 이미지를 FC layer에 바로 넣으면 어떤 문제가 생길까?

FC layer(fully connected layer)에서는 각 노드가 모든 입력과 연결됩니다. 사진을 한 줄로 펼쳐 넣으면 노드 하나에 픽셀 수만큼 가중치가 필요합니다. 사진이 커질수록 가중치가 늘고, 같은 윤곽도 나타나는 위치에 따라 다른 가중치로 계산합니다.

귀가 사진 어디에 있어도 윤곽을 찾는 방법은 같습니다. CNN은 이 점을 이용해 같은 filter를 여러 위치에 적용합니다.

## CNN의 작동 원리

### 1. Convolutional layer에서 feature map 만들기

**Filter**는 이웃한 픽셀에 곱할 가중치 배열입니다. 픽셀값에 각각의 가중치를 곱해 합하고 편향을 더하면 출력 한 칸이 됩니다.

밝기가 2, 8인 두 픽셀에 가중치가 $[-1,1]$이고 편향이 0인 filter를 적용하면 $-2+8=6$입니다. 이 filter는 오른쪽 픽셀이 왼쪽보다 얼마나 밝은지 계산합니다.

filter를 옮겨 가며 얻은 값을 위치별로 모으면 **feature map**이 됩니다. 학습을 통해 얕은 층은 경계에, 깊은 층은 경계가 모인 귀의 윤곽에 반응할 수 있습니다.

#### Padding과 stride

$5 \times 5$ 이미지 안에서 $3 \times 3$ filter를 한 칸씩 옮기면 출력은 $3 \times 3$입니다.

**Padding**은 이미지의 테두리 바깥을 채우는 방법입니다. 사방을 0으로 한 칸씩 채우면 모서리 픽셀에도 filter 중심을 놓을 수 있어 출력이 $5 \times 5$가 됩니다.

**Stride**는 filter가 한 번에 움직이는 칸 수입니다. 이 상태에서 두 칸씩 움직이면 가로와 세로로 세 위치씩 계산하므로 출력은 $3 \times 3$입니다.

#### 컬러 이미지의 채널은 어떻게 합칠까?

RGB 이미지에서는 filter 하나가 세 채널을 모두 덮습니다. 채널별 가중합을 합하고 편향을 한 번 더하면 출력 한 칸이 됩니다.

filter 하나가 feature map 하나를 만듭니다. $1 \times 1$ filter도 같은 위치의 채널들을 섞을 수 있고, filter 수를 입력 채널 수보다 적게 두면 출력 채널이 줄어듭니다.

### 2. Max pooling으로 feature map 줄이기

**Max pooling**은 구역마다 가장 큰 값만 남깁니다. $2 \times 2$ 구역의 값이 1, 6, 2, 3이면 출력은 6입니다. 같은 구역 안에서 6의 위치가 바뀌어도 출력은 같습니다.

### 3. FC layer에서 분류하기

마지막 feature map들을 한 줄로 펼쳐 FC layer에 넣으면 강아지와 고양이의 점수가 하나씩 나옵니다. 6편에서 본 softmax로 두 점수를 확률로 바꾸고, 확률이 높은 쪽을 고릅니다.
