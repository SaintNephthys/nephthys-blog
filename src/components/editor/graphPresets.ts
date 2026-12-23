/**
 * 그래프 작성 창의 주제별 프리셋 — 그래프와 슬라이더가 한 세트인 완성된 DSL.
 * 프리셋을 추가하면 회귀 테스트(npm run test:graph)가 전부 파싱되는지 확인한다.
 */

export interface GraphPreset {
  key: string
  name: string
  desc: string
  spec: string
}

export interface PresetTopic {
  key: string
  name: string
  items: GraphPreset[]
}

export const PRESET_TOPICS: PresetTopic[] = [
  {
    key: 'vector',
    name: '벡터',
    items: [
      {
        key: 'v-ops',
        name: '벡터의 연산',
        desc: '합·차와 그 크기',
        spec: `view x[-4, 8] y[-2, 6] equal
a: vector((0, 0), (4, 1))
b: vector((0, 0), (p, q))
c: vector((0, 0), (4 + p, 1 + q))
d: vector((p, q), (4, 1))
segment((4, 1), (4 + p, 1 + q))
segment((p, q), (4 + p, 1 + q))
label((4.1, 0.6), "a")
label((p - 0.5, q + 0.2), "b")
label((4.2 + p, 1.1 + q), "a+b")
style a: blue
style b: red
style c: purple
style d: green
value("|a+b|", sqrt((4 + p)^2 + (1 + q)^2))
value("|a-b|", sqrt((4 - p)^2 + (1 - q)^2))
p = 1 : [-3, 3, 0.1]
q = 3 : [-1, 4, 0.1]`,
      },
      {
        key: 'v-space',
        name: '3차원 공간 벡터',
        desc: '3차원 — 성분과 크기',
        spec: `view x[0, 4] y[0, 4] z[0, 4]
v: vector((0, 0, 0), (p, q, h))
segment((p, q, h), (p, q, 0))
segment((0, 0, 0), (p, q, 0))
segment((p, 0, 0), (p, q, 0))
segment((0, q, 0), (p, q, 0))
label((p, q, h), "v")
style v: blue
value("|v|", sqrt(p^2 + q^2 + h^2))
p = 2 : [0, 4, 0.1]
q = 3 : [0, 4, 0.1]
h = 3 : [0, 4, 0.1]`,
      },
      {
        key: 'v-position',
        name: '위치 벡터',
        desc: '두 점을 잇는 벡터',
        spec: `view x[-1, 7] y[-1, 5] equal
u: vector((0, 0), (1, 3))
v: vector((0, 0), (p, q))
w: vector((1, 3), (p, q))
A: point(1, 3)
B: point(p, q)
label((0.6, 3.4), "A")
label((p + 0.2, q + 0.3), "B")
style u: blue
style v: red
style w: purple
value("AB의 x성분", p - 1)
value("AB의 y성분", q - 3)
value("|AB|", sqrt((p - 1)^2 + (q - 3)^2))
p = 5 : [0, 6, 0.1]
q = 2 : [0, 4, 0.1]`,
      },
      {
        key: 'v-dot',
        name: '벡터 내적',
        desc: '정사영과 사잇각 — 재생',
        spec: `t = 60 : [0, 180, 1]
animate t: 0 -> 180, 6s, loop

--- 정사영
view x[-3.5, 4.5] y[-1, 4] equal
a: vector((0, 0), (4, 0))
b: vector((0, 0), (3cos(t*pi/180), 3sin(t*pi/180)))
h: segment((3cos(t*pi/180), 3sin(t*pi/180)), (3cos(t*pi/180), 0))
H: point(3cos(t*pi/180), 0)
hide H.value
style a: blue
style b: red
style h H: green
value("a·b", 4*3cos(t*pi/180))

--- 사잇각과 내적
view x[0, 180] y[-14, 14]
f(x) = 12cos(x*pi/180)
line((0, 0), 0)
point(f, t)`,
      },
      {
        key: 'v-laws',
        name: '벡터의 대수적 성질',
        desc: '교환법칙·분배법칙',
        spec: `k = 1.2 : [-0.5, 1.4, 0.1]

--- 교환법칙 a + b = b + a
view x[-1, 6] y[-1, 6] equal
a: vector((0, 0), (3, 1))
b: vector((3, 1), (4, 4))
c: vector((0, 0), (1, 3))
d: vector((1, 3), (4, 4))
s1: vector((0, 0), (4, 4))
style a d: blue
style b c: red
style s1: purple

--- 분배법칙 k(a + b) = ka + kb
view x[-3, 7] y[-2, 6] equal
ka: vector((0, 0), (3k, k))
kb: vector((3k, k), (4k, 4k))
sum1: vector((0, 0), (4k, 4k))
segment((0, 0), (4, 4))
style ka: blue
style kb: red
style sum1: purple
value("k(a+b)의 x성분", k*(3 + 1))
value("ka+kb의 x성분", 3k + 1*k)`,
      },
      {
        key: 'v-cross',
        name: '벡터 외적',
        desc: '3차원 — 두 벡터에 수직임을 확인',
        spec: `view x[-2, 3] y[-2, 3] z[-1, 4] angle[-60, 25]
a: vector((0, 0, 0), (2, 0, k))
b: vector((0, 0, 0), (0, 2, 1))
c: vector((0, 0, 0), (-2k, -2, 4))
S: polygon((0, 0, 0), (2, 0, k), (2, 2, k + 1), (0, 2, 1))
label((2, 0, k), "a")
label((0, 2, 1), "b")
label((-2k, -2, 4), "a×b")
style a: blue
style b: red
style c: purple
style S: gray
value("넓이 |a×b|", sqrt(4k^2 + 4 + 16))
value("a·(a×b)", 2*(-2k) + 0*(-2) + k*4)
value("b·(a×b)", 0*(-2k) + 2*(-2) + 1*4)
k = 0.5 : [-1, 1, 0.1]`,
      },
      {
        key: 'p-vector',
        name: '벡터의 합과 내적',
        desc: '색으로 구분한 벡터 + 내적·크기 값',
        spec: `view x[-3, 7] y[-1, 5] equal
a: vector((0, 0), (3, 1))
b: vector((0, 0), (p, q))
c: vector((0, 0), (3 + p, 1 + q))
segment((3, 1), (3 + p, 1 + q))
segment((p, q), (3 + p, 1 + q))
style a: blue
style b: red
style c: purple
value("a·b", 3p + q)
value("|a+b|", sqrt((3 + p)^2 + (1 + q)^2))
p = 1 : [-2, 3, 0.1]
q = 3 : [0, 3, 0.1]`,
      },
      {
        key: 'p-cross',
        name: '외적과 사잇각',
        desc: '3차원 — 각도에 따른 넓이의 변화',
        spec: `view x[-2, 3] y[-1, 4] z[-1, 5]
a: vector((0, 0, 0), (2, 0, 0))
b: vector((0, 0, 0), (2cos(t*pi/180), 2sin(t*pi/180), 0))
c: vector((0, 0, 0), (0, 0, 4sin(t*pi/180)))
polygon((0, 0, 0), (2, 0, 0), (2 + 2cos(t*pi/180), 2sin(t*pi/180), 0), (2cos(t*pi/180), 2sin(t*pi/180), 0))
label((0, 0, 4sin(t*pi/180)), "a×b")
style a: blue
style b: red
style c: purple
value("|a×b|", 4sin(t*pi/180))
t = 60 : [10, 170, 1]`,
      },
    ],
  },
  {
    key: 'plane',
    name: '직선·평면',
    items: [
      {
        key: 'g-line',
        name: '직선의 방정식',
        desc: '평면과 공간의 직선',
        spec: `t = 1 : [-1, 1.4, 0.05]

--- 평면의 직선
view x[-3, 7] y[-3, 5] equal
L: 2x - 3y = -1
x = 5
vector((1, 1), (3, -2))
P: point(1 + 3t, 1 + 2t)

--- 공간의 직선
view x[-1, 3] y[-2, 4] z[-1, 2] angle[-35, 25]
l: line((1, 1, 0), (1, 2, 1))
v: vector((1, 1, 0), (2, 3, 1))
Q: point(1 + t, 1 + 2t, t)
segment((1 + t, 1 + 2t, t), (1 + t, 1 + 2t, 0))
style l: blue
style v: red`,
      },
      {
        key: 'g-plane',
        name: '평면의 방정식',
        desc: '3차원 — 법선 벡터로 기울이기',
        spec: `view x[-1, 4] y[-1, 4] z[-1, 4] angle[70, 15]
E: plane((1, 1, 1), (1, 1, k))
v: vector((1, 1, 1), (2, 2, 1 + k))
segment((1, 1, 1), (3, -1, 1))
P: point(1, 1, 1)
label((2, 2, 1 + k), "n")
style v: red
value("상수항 d", 1 + 1 + k)
value("n·(평면 위의 벡터)", 1*2 + 1*(-2) + k*0)
k = 1 : [-1, 2, 0.1]`,
      },
      {
        key: 'g-distance',
        name: '점과 평면과의 거리',
        desc: '3차원 — 수선의 발',
        spec: `view x[-1, 5] y[-1, 5] z[-1, 5] angle[70, 15]
E: plane((1, 1, 1), (1, 1, 1))
P: point(3, 3, k)
H: point(3 - (3 + k)/3, 3 - (3 + k)/3, k - (3 + k)/3)
d: segment((3, 3, k), (3 - (3 + k)/3, 3 - (3 + k)/3, k - (3 + k)/3))
label((3, 3, k), "P")
style d: red
value("거리", abs(3 + 3 + k - 3)/sqrt(1^2 + 1^2 + 1^2))
k = 3 : [0, 5, 0.1]`,
      },
    ],
  },
  {
    key: 'matrix',
    name: '행렬',
    items: [
      {
        key: 'm-det',
        name: '벡터와 행렬식',
        desc: '넓이(2차)와 부피(3차)',
        spec: `p = 3 : [-2, 4, 0.1]
h = 3 : [0.5, 3.5, 0.1]

--- 2차 행렬식 = 넓이
view x[-3, 6] y[-1, 5] equal
polygon((0, 0), (p, 1), (p + 1, 4), (1, 3))
a: vector((0, 0), (p, 1))
b: vector((0, 0), (1, 3))
style a: blue
style b: red
style polygon: gray
value("det(a, b)", p*3 - 1*1)

--- 3차 행렬식 = 부피
view x[0, 4] y[0, 4] z[0, 4]
polygon((0, 0, 0), (3, 0, 0), (4, 2, 0), (1, 2, 0))
polygon((0, 1, h), (3, 1, h), (4, 3, h), (1, 3, h))
polygon((0, 0, 0), (3, 0, 0), (3, 1, h), (0, 1, h))
polygon((1, 2, 0), (4, 2, 0), (4, 3, h), (1, 3, h))
polygon((0, 0, 0), (1, 2, 0), (1, 3, h), (0, 1, h))
polygon((3, 0, 0), (4, 2, 0), (4, 3, h), (3, 1, h))
a3: vector((0, 0, 0), (3, 0, 0))
b3: vector((0, 0, 0), (1, 2, 0))
c3: vector((0, 0, 0), (0, 1, h))
style a3: blue
style b3: red
style c3: green
style polygon polygon2 polygon3 polygon4 polygon5 polygon6: gray
value("det(a, b, c)", 3*2*h)`,
      },
      {
        key: 'm-transform',
        name: '행렬 연산',
        desc: '선형변환 — 재생',
        spec: `view x[-3, 5] y[-1, 5] equal
U: polygon((0, 0), (1, 0), (1, 1), (0, 1))
T: polygon((0, 0), (1 + m, m), (1, 1 + 3m), (-m, 1 + 2m))
i1: vector((0, 0), (1 + m, m))
j1: vector((0, 0), (-m, 1 + 2m))
style U: gray
style T: purple
style i1: blue
style j1: red
value("det", (1 + m)*(1 + 2m) + m*m)
m = 1 : [0, 1, 0.01]
animate m: 0 -> 1, 3s, loop`,
      },
      {
        key: 'm-system',
        name: '연립 방정식',
        desc: '두 직선·세 평면의 교점',
        spec: `c = 5 : [0, 8, 0.1]

--- 2x + y = c, x − y = 1
view x[-3, 6] y[-3, 6] equal
f(x) = c - 2x
g(x) = x - 1
intersect(f, g)

--- 세 평면의 교점
view x[-1, 4] y[-1, 4] z[-1, 4] angle[-55, 40]
A: plane((2, 1, 1), (1, 1, 1))
B: plane((2, 1, 1), (1, -1, 0))
C: plane((2, 1, 1), (0, 1, -2))
P: point(2, 1, 1)
style A: blue
style B: red
style C: green`,
      },
    ],
  },
  {
    key: 'deriv',
    name: '미분',
    items: [
      {
        key: 'd-average',
        name: '평균 변화율',
        desc: '할선이 접선에 가까워지는 과정',
        spec: `f(x) = x^2
secant(f, 1, 1 + h)
tangent(f, 1)
style secant: red
style tangent: green
h = 1 : [0.01, 2, 0.01]
view x[-1, 4] y[-2, 9]`,
      },
      {
        key: 'p-tangent',
        name: '접선과 도함수',
        desc: '미분 수업 데모 — f·f′·접선',
        spec: `f(x) = x^3 - 3x
f'
tangent(f, t)
view x[-3, 3] y[-5, 5]
t = 1 : [-2.5, 2.5]`,
      },
      {
        key: 'd-implicit',
        name: '음함수 미분',
        desc: '원의 접선과 방향장',
        spec: `view x[-5, 5] y[-4, 4] equal
C: x^2 + y^2 = 9
y' = -x/y
P: point(3cos(t*pi/180), 3sin(t*pi/180))
T: line((3cos(t*pi/180), 3sin(t*pi/180)), -cos(t*pi/180)/sin(t*pi/180))
style T: red
value("기울기 -x/y", -cos(t*pi/180)/sin(t*pi/180))
t = 60 : [5, 175, 1]`,
      },
      {
        key: 'd-trig',
        name: '삼각함수의 미분',
        desc: 'sin x와 tan x',
        spec: `t = 1 : [-1.4, 1.4, 0.05]

--- sin x와 cos x
view x[-2pi, 2pi] y[-2, 2]
f(x) = sin(x)
f'
tangent(f, t)
style tangent: green

--- tan x와 sec² x
view x[-4, 4] y[-6, 8]
g(x) = tan(x)
g'
tangent(g, t)
style tangent: green`,
      },
      {
        key: 'd-log',
        name: '로그함수의 미분',
        desc: 'ln x와 밑이 a인 로그',
        spec: `f(x) = ln(x)
f'
g(x) = ln(x)/ln(a)
tangent(f, t)
style g: purple
style tangent: green
a = 2 : [1.5, 10, 0.1]
t = 2 : [0.2, 6, 0.1]
view x[-1, 8] y[-4, 4]`,
      },
      {
        key: 'd-exp',
        name: '지수함수의 미분',
        desc: '밑 a와 도함수의 관계',
        spec: `f(x) = a^x
f'
tangent(f, t)
style tangent: green
value("ln a", ln(a))
a = 2 : [1.2, 4, 0.01]
t = 1 : [-2, 2, 0.05]
view x[-3, 3] y[-1, 8]`,
      },
      {
        key: 'd-descent',
        name: '경사하강법',
        desc: '1변수 곡선과 2변수 등고선',
        spec: `r = 0.05 : [0.01, 0.32, 0.01]
i = 2 : [-2.2, 2.2, 0.1]

--- 1변수 함수
view x[-2.5, 2.5] y[0, 5]
f(x) = x^4/4 - x^2 + x/4 + 2
g(u) = u - r*f'(u)
P0: point(f, i)
P1: point(f, g(i))
P2: point(f, g(g(i)))
P3: point(f, g(g(g(i))))
P4: point(f, g(g(g(g(i)))))
hide P1.value P2.value P3.value
style P0: black

--- 2변수 함수의 등고선
view x[-4.5, 4.5] y[-3, 3] equal
c1: x^2 + 3y^2 = 1
c2: x^2 + 3y^2 = 5
c3: x^2 + 3y^2 = 11
c4: x^2 + 3y^2 = 19
style c1 c2 c3 c4: gray
v1: vector((3.5, 1.5), (3.5*(1-2r), 1.5*(1-6r)))
v2: vector((3.5*(1-2r), 1.5*(1-6r)), (3.5*(1-2r)^2, 1.5*(1-6r)^2))
v3: vector((3.5*(1-2r)^2, 1.5*(1-6r)^2), (3.5*(1-2r)^3, 1.5*(1-6r)^3))
v4: vector((3.5*(1-2r)^3, 1.5*(1-6r)^3), (3.5*(1-2r)^4, 1.5*(1-6r)^4))
style v1 v2 v3 v4: red
value("4번 이동 후 함숫값", (3.5*(1-2r)^4)^2 + 3*(1.5*(1-6r)^4)^2)`,
      },
    ],
  },
  {
    key: 'integral',
    name: '적분',
    items: [
      {
        key: 'i-indefinite',
        name: '부정적분',
        desc: '적분상수와 방향장',
        spec: `f(x) = x^2 - 1
y' = x^2 - 1
F(x) = x^3/3 - x + c
tangent(F, t)
style F: purple
style tangent: green
c = 1 : [-3, 3, 0.1]
t = 2 : [-2.5, 2.5, 0.1]
view x[-3, 3] y[-4, 4]`,
      },
      {
        key: 'i-trig',
        name: '삼각함수의 부정적분',
        desc: 'cos x와 sin x',
        spec: `c = 0 : [-1.5, 1.5, 0.1]
t = 1 : [-6, 6, 0.1]

--- cos x의 부정적분
view x[-2pi, 2pi] y[-3, 3]
f(x) = cos(x)
F(x) = sin(x) + c
y' = cos(x)
tangent(F, t)
style F: purple
style tangent: green

--- sin x의 부정적분
view x[-2pi, 2pi] y[-3, 3]
g(x) = sin(x)
G(x) = -cos(x) + c
y' = sin(x)
tangent(G, t)
style G: purple
style tangent: green`,
      },
      {
        key: 'i-definite',
        name: '구분구적법과 정적분',
        desc: '직사각형의 합과 극한 — 재생',
        spec: `n = 8 : [1, 100, 1]
animate n: 1 -> 60, 6s, once

--- 직사각형의 합
view x[-0.5, 2.5] y[-0.5, 4.5]
f(x) = x^2
riemann(f, [0, 2], n, right)
integral(f, [0, 2])
hide integral.area

--- 합의 극한
view x[0, 61] y[2, 9]
a_n = sum(k, 1, n, (2k/n)^2 * 2/n), n in [1, 60]
line((0, 8/3), 0)
value("정적분", 8/3)`,
      },
      {
        key: 'p-riemann',
        name: '리만합 → 정적분',
        desc: 'n을 키우면 ∫ 값에 수렴',
        spec: `f(x) = x^2
riemann(f, [0, 2], n, mid)
integral(f, [0, 2])
hide integral.area
view x[-0.5, 2.5] y[-0.5, 4.5]
n = 4 : [1, 100, 1]`,
      },
    ],
  },
  {
    key: 'func',
    name: '함수·방정식',
    items: [
      {
        key: 'p-unit',
        name: '단위원과 sin·cos',
        desc: '3구역 동기화 + 애니메이션',
        spec: `t = 45 : [0, 360, 1]
animate t: 0 -> 360, 8s, loop
--- 단위원 (θ = t°)
view x[-1.3, 1.3] y[-1.3, 1.3] equal
C: x^2 + y^2 = 1
vector((0, 0), (cos(t*pi/180), sin(t*pi/180)))
segment((cos(t*pi/180), sin(t*pi/180)), (cos(t*pi/180), 0))
segment((cos(t*pi/180), sin(t*pi/180)), (0, sin(t*pi/180)))
--- sin(x°)
view x[0, 360] y[-1.2, 1.2]
f(x) = sin(x*pi/180)
point(f, t)
--- cos(x°)
view x[0, 360] y[-1.2, 1.2]
g(x) = cos(x*pi/180)
point(g, t)`,
      },
      {
        key: 'p-circle',
        name: '원과 직선의 위치 관계',
        desc: '음함수 원 + 직선 + 교점',
        spec: `view x[-4, 4] y[-4, 4] equal
C: x^2 + y^2 = r^2
l: y = x + k
intersect(C, l)
r = 2 : [0.5, 3]
k = 1 : [-4, 4]`,
      },
      {
        key: 'p-field',
        name: '방향장과 해곡선',
        desc: 'ODE 데모 — 기울기장 위 해',
        spec: `y' = x - y
f(x) = x - 1 + c*exp(-x)
view x[-4, 4] y[-4, 4]
c = 1 : [-3, 3]`,
      },
      {
        key: 'p-taylor',
        name: '테일러 부분합',
        desc: 'sum()으로 sin의 급수 근사',
        spec: `f(x) = sin(x)
g(x) = sum(k, 0, n, (-1)^k * x^(2k+1) / fact(2k+1))
view x[-2pi, 2pi] y[-2, 2]
n = 1 : [0, 8, 1]`,
      },
    ],
  },
]
