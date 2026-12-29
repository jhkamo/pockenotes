## 비마르코프 동역학 요약

**메모리 커널(memory kernel)**은 공동의 왕복 시간 $\tau = 2L/c$로 정해집니다. 가격은 \$5이고 `a_b`는 변수입니다.

$$
\dot{c}(t) = -\frac{\gamma}{2} c(t) - \gamma \sum_{n=1}^{\infty} e^{i n \phi}\, c(t - n\tau)\,\Theta(t - n\tau)
$$

1. 첫째 단계:

   $$
   H = \begin{pmatrix} 0 & g \\ g & -\Delta \end{pmatrix}
   $$

   - 하위 항목 $|e,0\rangle$
   - **중요(주의)**이므로 확인
     1. 더 깊은 항목
2. 둘째 단계

   ```python
   import numpy as np

   def f(x):
       return x**2  # 주석
   ```

| 상태 | 에너지 | 노름 |
| --- | ---: | :---: |
| $\vert \psi\rangle$ | $\hbar\omega$ | $\Vert x\Vert$ |
| `a\|b` | 2 | 3 |

> 인용문 *기울임* 과 [링크](https://example.com/a)

- [x] 끝난 일
- [ ] 남은 일

```
no language
```
