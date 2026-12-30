# AI crawler rules

Default: Allow search and citation bots. No new training-bot rule is added. Current behaviour is recorded here.

| Bot | Purpose | Rule | Why |
|---|---|---|---|
| GPTBot | training | Allow | Current robots.txt allows every agent. No new training rule is added. |
| OAI-SearchBot | search | Allow | Search and citation in ChatGPT search. |
| ClaudeBot | training | Allow | Current robots.txt allows every agent. No new training rule is added. |
| Claude-SearchBot | search | Allow | Search and citation in Claude. |
| PerplexityBot | search | Allow | Search and citation in Perplexity. |
| Google-Extended | training | Allow | Current robots.txt allows every agent. No new training rule is added. |

Generated from `data/ai-bots.json`. The docs build writes the same rules to Pages `robots.txt`. Crawlers read `robots.txt` only at the host root, so on a project site this file is advisory.
