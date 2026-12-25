# Where the showpieces come from

| File | What it holds | Source |
|---|---|---|
| `descent.bin` | Loss of a small model at each of 93 saved checkpoints, every weight nudged sideways by 97 amounts | Our own EDU-01 training run. Method: filter-normalised slices, [Li et al. 2018](https://arxiv.org/abs/1712.09913) |
| `transformer.bin` | All 997,440 weights of the finished model, one byte each, and its activity for 17 + 42 | Our own EDU-01 training run |
| `curve.bin` | Forty multiples of a point on the curve 37.a1, and contour lines of x on its torus | [PARI/GP](https://pari.math.u-bordeaux.fr/) |
| `rank.bin` | Four L-functions near s = 1, each divided by its leading coefficient, and the height pairing of each curve's points | [PARI/GP](https://pari.math.u-bordeaux.fr/) |
| `climb.bin` | Points on four curves mod p, over p, multiplied up over the good primes to 199,999 | [PARI/GP](https://pari.math.u-bordeaux.fr/) |
| `legendre.bin` | Strokes made from the picture named here, with key strokes placed by hand | Legendre: watercolour caricature by Julien-Leopold Boilly, 1820, public domain, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Legendre_and_Fourier_(1820).jpg) |
| `fourier.bin` | Strokes made from the picture named here, with key strokes placed by hand | Fourier: engraving after Julien-Leopold Boilly, early 19th century, public domain, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Fourier2_-_restoration1.jpg) |

`tools/pack_showpieces.py` wrote these files. `tools/engraving.py` makes the Fourier strokes and strokes for new faces.
