# ESON 1.4.0-rc.1

Release candidate for the eval-free parser and serializer hardening program. The prior audited source passed 116,514 assertions, 283 mandatory JSONTestSuite verdicts, 300,000 fixed-corpus replays and 187,737 independent output checks. Live Illustrator experiments demonstrated 4.77x long-path and 1.78x multilingual gains for first-span scanning and 1.22x numeric-geometry improvement for native number recognition. See [candidate evidence](docs/HARDENING-CANDIDATE.md).

**Not a stable release:** native binding and acceleration packaging remain required. The fresh GitHub clone, final combined live benchmark and four primary live artifact checks passed. No performance comparison to the previous release is claimed. Mutable parse-result caching has been removed; fresh construction is intentional. Unrepresentable host property keys fail closed.

## Final candidate results

| numeric | 18.83 ms | 14.23 ms | 1.323x |
| mixed | 17.80 ms | 13.96 ms | 1.290x |
| long | 88.39 ms | 15.03 ms | 6.127x |
| escaped | 48.51 ms | 42.19 ms | 1.035x |
| unicode | 32.22 ms | 15.13 ms | 2.147x |
| pretty | 25.89 ms | 24.27 ms | 1.107x |

Runtime vendor reduced from 17,931 to 15,400 bytes (14.1%); 5,014 artifact parity comparisons passed. Direct cumulative measurements above compare the final parser to the hardened scalar baseline. Native/ESPACK artifacts are not included in this prerelease. No consumer installation is changed.
