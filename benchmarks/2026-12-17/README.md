# Axiom local model evaluation · 2026-12-17

[Item outcomes](outcomes.csv) · [Verification script](verify.py)

Run `python3 verify.py` in this directory. The script uses the Python standard library. It checks item counts and ID alignment, then computes latency summaries and paired comparisons. No model download is required.

| Model | Simple /400 | Multiple /200 | Irrelevance /240 | BFCL subset /840 | Median / p95 (s) | File tasks /50 |
|---|---:|---:|---:|---:|---:|---:|
| Qwen3.5 9B | 372 | 187 | 176 | 735 | 14.58 / 31.18 | 50 |
| Qwen3.5 4B | 368 | 190 | 171 | 729 | 8.49 / 17.55 | 50 |
| LFM3-VL 2B | 363 | 184 | 98 | 645 | 2.92 / 7.06 | 50 |

Each model ran separately on one Apple M4 with 16 GiB of unified memory using llama.cpp, Q4_K_M GGUF, 8,192 tokens of context, automatic tool choice, temperature zero and up to 512 generated tokens per request. These are evaluation settings. The chat app can use other settings.

The BFCL V4 subset uses 840 distinct questions per model from three categories of [Gorilla](https://github.com/ShishirPatil/gorilla/tree/main/berkeley-function-call-leaderboard/bfcl_eval). We scored structured calls locally. Irrelevance requires no call. Length stops count as failures. The results cover only these categories. Each row records one client request, including failures and excluding server startup. Timing varies with load.

File tasks separately measure elapsed time for 20 direct reads, 20 index lookups and 10 retries after a simulated read failure. Each task allows five model turns and requires writing the expected value to a temporary file. IDs are scoped to the suite. These short tasks do not establish long-running reliability.

## 中文说明

在本目录执行 `python3 verify.py` 即可复算。数据包含三个模型各 840 道 BFCL V4 子集题目与 50 道独立文件任务，共 2,670 条记录。每行只保留模型、测试集、题号、类别、是否通过、耗时（秒）和错误类型。没有原始对话或工具参数。

在同一台 16 GiB Apple M4 上串行测试。表中延迟仅统计 BFCL 请求，包含失败请求，不含服务启动。输出达到 512 token 上限按失败计。三类题目的结果不能代表完整 BFCL 排名，文件任务也不能证明长时间运行的可靠性。
