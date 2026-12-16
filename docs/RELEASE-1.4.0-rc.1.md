# ESON 1.4.0-rc.1

Release candidate for the eval-free parser and serializer hardening program. The prior audited source passed 116,514 assertions, 283 mandatory JSONTestSuite verdicts, 300,000 fixed-corpus replays and 187,737 independent output checks. Live Illustrator experiments demonstrated 4.77x long-path and 1.78x multilingual gains for first-span scanning and 1.22x numeric-geometry improvement for native number recognition. See [candidate evidence](docs/HARDENING-CANDIDATE.md).

**Not a stable release:** final combined live benchmark, native binding, acceleration packaging and post-transfer verification remain required. No performance comparison to the previous release is claimed. Mutable parse-result caching has been removed; fresh construction is intentional. Unrepresentable host property keys fail closed.
