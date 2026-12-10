/**
 * Hand-authored registry pins.
 *
 * Every field here wins over the automated HuggingFace / ModelScope lookup and over
 * data/links.curated.json. Entries are intentionally explicit: the automated search
 * happily returns third-party finetunes and same-name projects (e.g. "TRACE" →
 * PII-Tracer), so model identity has to be pinned by hand.
 *
 * Every URL is HTTP-verified by `npm run links:verify`; invalid ones are dropped at
 * build time by scripts/verify-links.mjs.
 *
 * Fields: hf (repo or null), modelscope (repo or null), github, homepage, paper, org, note, skip
 */
const QWEN = "https://qwen.ai/";

export const OVERRIDES = {
  /* ---------------------------------------------------------------- baselines */
  "human": { org: "Human baseline", org_zh: "人类基线", skip: true },
  "human-test-mini": { org: "Human baseline", org_zh: "人类基线", skip: true },
  "random-guess": { org: "Random baseline", org_zh: "随机基线", skip: true },
  "most-frequent-choice": { org: "Baseline", org_zh: "基线", skip: true },

  /* ------------------------------------------------------------ Daily-Omni models */
  "abot-omni-preview-agentic-framework": { org: "ABot", note: "Closed agentic framework built on the Qwen Omni API", note_zh: "闭源 Agentic Framework，构建于 Qwen Omni API 之上" },
  "agibot-wita-omni-1-0": { org: "AGIBOT", homepage: "https://www.agibot.com/", note: "Closed; AGIBOT WITA series", note_zh: "闭源，AGIBOT WITA 系列" },
  "agibot-x-lab-wita-omni-preview": { org: "AGIBOT", homepage: "https://www.agibot.com/" },
  "qwen3-8-omni-flash-thinking-xhigh": { org: "Qwen", homepage: QWEN, note: "API model; weights not released", note_zh: "API 模型，未开放权重" },
  "qwen3-5-omni-plus": { org: "Qwen", homepage: QWEN, note: "API model; weights not released", note_zh: "API 模型，未开放权重" },
  "qwen3-5-omni-flash": { org: "Qwen", homepage: QWEN, note: "API model; weights not released", note_zh: "API 模型，未开放权重" },
  "qwen3-8-omni-flash": { org: "Qwen", homepage: QWEN, note: "API model; weights not released", note_zh: "API 模型，未开放权重" },
  "qwen-vl-max": { org: "Qwen", homepage: QWEN, note: "API model; weights not released", note_zh: "API 模型，未开放权重" },
  "gemini-2-0-flash": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-0-flash-lite": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-5-flash": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-5-flash-lite": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-5-pro": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-3-1-pro-preview": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-pro-2-0-flash": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-pro-v1-5": { org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gpt-4o": { org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/" },
  "gpt4o-weak-cap": { org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/", note: "GPT-4o + weak-caption cascade", note_zh: "GPT-4o + 弱 caption 级联" },
  "gpt4o-strong-cap": { org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/", note: "GPT-4o + strong-caption cascade", note_zh: "GPT-4o + 强 caption 级联" },
  "gpt-4v": { org: "OpenAI", homepage: "https://openai.com/index/gpt-4v-system-card/" },
  "gpt-5": { org: "OpenAI", homepage: "https://openai.com/index/introducing-gpt-5/" },
  "doubao-seed-2-0-lite": { org: "ByteDance", homepage: "https://www.volcengine.com/product/doubao", note: "Doubao API on Volcano Engine", note_zh: "火山引擎豆包 API" },
  "deepseek-v3-671b": { org: "DeepSeek", hf: "deepseek-ai/DeepSeek-V3", github: "https://github.com/deepseek-ai/DeepSeek-V3", paper: "https://arxiv.org/abs/2412.19437" },

  "nvidia-nemotron-3-nano-omni-30b-a3b": { org: "NVIDIA", hf: "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-BF16" },
  "qwen3-omni-30b-a3b-instruct": { org: "Qwen", hf: "Qwen/Qwen3-Omni-30B-A3B-Instruct", github: "https://github.com/QwenLM/Qwen3-Omni" },
  "qwen3-omni-30b-a3b-thinking": { org: "Qwen", hf: "Qwen/Qwen3-Omni-30B-A3B-Thinking", github: "https://github.com/QwenLM/Qwen3-Omni" },
  "qwen2-5-omni-7b-instruct": { org: "Qwen", hf: "Qwen/Qwen2.5-Omni-7B", github: "https://github.com/QwenLM/Qwen2.5-Omni", paper: "https://arxiv.org/abs/2503.20215" },
  "qwen2-5-omni-3b-instruct": { org: "Qwen", hf: "Qwen/Qwen2.5-Omni-3B", github: "https://github.com/QwenLM/Qwen2.5-Omni", paper: "https://arxiv.org/abs/2503.20215" },
  "daily-omni-baseline-qwen2-5": { org: "Fudan University", github: "https://github.com/lliar-liar/Daily-Omni", note: "Official baseline (fine-tuned Qwen2.5)", note_zh: "官方 baseline（Qwen2.5 微调）" },
  "qwen3-vl-30b-a3b-instruct": { org: "Qwen", hf: "Qwen/Qwen3-VL-30B-A3B-Instruct", github: "https://github.com/QwenLM/Qwen3-VL" },
  "qwen3-vl-8b-instruct": { org: "Qwen", hf: "Qwen/Qwen3-VL-8B-Instruct", github: "https://github.com/QwenLM/Qwen3-VL" },
  "qwen3-vl-4b-instruct": { org: "Qwen", hf: "Qwen/Qwen3-VL-4B-Instruct", github: "https://github.com/QwenLM/Qwen3-VL" },
  "qwen2-5-vl-7b-instruct": { org: "Qwen", hf: "Qwen/Qwen2.5-VL-7B-Instruct", github: "https://github.com/QwenLM/Qwen2.5-VL" },
  "qwen2-5-vl-3b-instruct": { org: "Qwen", hf: "Qwen/Qwen2.5-VL-3B-Instruct", github: "https://github.com/QwenLM/Qwen2.5-VL" },
  "qwen2-5-14b-instruct": { org: "Qwen", hf: "Qwen/Qwen2.5-14B-Instruct", github: "https://github.com/QwenLM/Qwen2.5" },
  "audio-flamingo-3-7b": { org: "NVIDIA", hf: "nvidia/audio-flamingo-3", github: "https://github.com/NVIDIA/audio-flamingo" },
  "qwen2-audio-7b": { org: "Qwen", hf: "Qwen/Qwen2-Audio-7B-Instruct", github: "https://github.com/QwenLM/Qwen2-Audio", paper: "https://arxiv.org/abs/2407.10759" },
  "ola-7b": { org: "Tsinghua University", hf: "THUdyh/Ola-7b", github: "https://github.com/Ola-Omni/Ola", paper: "https://arxiv.org/abs/2502.04328" },
  "videollama2-7b": { org: "Alibaba DAMO", hf: "DAMO-NLP-SG/VideoLLaMA2-7B", github: "https://github.com/DAMO-NLP-SG/VideoLLaMA2", paper: "https://arxiv.org/abs/2406.07476" },
  "unified-io-2-xl-3b": { org: "Allen AI", hf: null, github: "https://github.com/allenai/unified-io-2", note: "Allen AI unified multimodal model", note_zh: "Allen AI 统一多模态模型" },
  "unified-io-2-xxl-8b": { org: "Allen AI", hf: null, github: "https://github.com/allenai/unified-io-2" },
  "unified-io-2-l-1b": { org: "Allen AI", hf: null, github: "https://github.com/allenai/unified-io-2" },

  /* -------------------------------------------------------------- TimeLens models */
  "timelens-7b": { org: "Tencent ARC", hf: "TencentARC/TimeLens-7B", github: "https://github.com/TencentARC/TimeLens", paper: "https://arxiv.org/abs/2512.14698" },
  "timelens-8b": { org: "Tencent ARC", hf: "TencentARC/TimeLens-8B", github: "https://github.com/TencentARC/TimeLens", paper: "https://arxiv.org/abs/2512.14698" },
  "timelens2-2b": { org: "Nanjing University", hf: "MCG-NJU/TimeLens2-2B", paper: "https://arxiv.org/abs/2512.14698" },
  "timelens2-4b": { org: "Nanjing University", hf: "MCG-NJU/TimeLens2-4B", paper: "https://arxiv.org/abs/2512.14698" },
  "timelens2-8b": { org: "Nanjing University", hf: "MCG-NJU/TimeLens2-8B", paper: "https://arxiv.org/abs/2512.14698" },
  "qwen3-vl-8b": { org: "Qwen", hf: "Qwen/Qwen3-VL-8B-Instruct", github: "https://github.com/QwenLM/Qwen3-VL" },
  "qwen3-vl-235b-a22b": { org: "Qwen", hf: "Qwen/Qwen3-VL-235B-A22B-Instruct", github: "https://github.com/QwenLM/Qwen3-VL" },
  "qwen2-5-vl-7b": { org: "Qwen", hf: "Qwen/Qwen2.5-VL-7B-Instruct", github: "https://github.com/QwenLM/Qwen2.5-VL" },
  "videochat-flash-7b": { org: "OpenGVLab", hf: "OpenGVLab/VideoChat-Flash-Qwen2-7B_res448", github: "https://github.com/OpenGVLab/VideoChat-Flash", paper: "https://arxiv.org/abs/2501.00574" },
  "videochat-r1-7b": { org: "OpenGVLab", hf: "OpenGVLab/VideoChat-R1_7B", github: "https://github.com/OpenGVLab/VideoChat-R1", paper: "https://arxiv.org/abs/2504.06958" },
  "time-r1-7b": { org: "Xiaomi", github: "https://github.com/xiaomi-research/time-r1", note: "Open weights linked from the project page", note_zh: "开源权重见项目主页" },
  "mimo-vl-7b": { org: "Xiaomi", hf: "XiaomiMiMo/MiMo-VL-7B-RL-2508", github: "https://github.com/XiaomiMiMo/MiMo-VL", paper: "https://arxiv.org/abs/2506.03569" },
  "trace": { org: "USTC", github: "https://github.com/gyxxyg/TRACE", note: "Video temporal grounding; not the PII-Tracer of the same name", note_zh: "视频时序定位，非同名 PII-Tracer" },
  "trace-uni": { org: "USTC", github: "https://github.com/gyxxyg/TRACE" },
  "timesuite": { org: "OpenGVLab", github: "https://github.com/OpenGVLab/TimeSuite" },
  "grounded-videollm": { org: "Nanjing University", hf: null, github: "https://github.com/WHB139426/Grounded-Video-LLM" },

  /* ------------------------------------------------------------------ MMAU models */
  "audio-flamingo-2": { org: "NVIDIA", hf: "nvidia/audio-flamingo-2", github: "https://github.com/NVIDIA/audio-flamingo", paper: "https://arxiv.org/abs/2503.03983" },
  "audio-flamingo-chat": { org: "NVIDIA", hf: null, github: "https://github.com/NVIDIA/audio-flamingo" },
  "qwen-audio-chat": { org: "Qwen", hf: "Qwen/Qwen-Audio-Chat", github: "https://github.com/QwenLM/Qwen-Audio", paper: "https://arxiv.org/abs/2311.07919" },
  "qwen2-audio": { org: "Qwen", hf: "Qwen/Qwen2-Audio-7B-Instruct", github: "https://github.com/QwenLM/Qwen2-Audio", paper: "https://arxiv.org/abs/2407.10759" },
  "qwen2-audio-instruct": { org: "Qwen", hf: "Qwen/Qwen2-Audio-7B-Instruct", github: "https://github.com/QwenLM/Qwen2-Audio", paper: "https://arxiv.org/abs/2407.10759" },
  "salamonn": { org: "Tsinghua University", github: "https://github.com/bytedance/SALMONN", note: "SALMONN-family audio-language model", note_zh: "SALMONN 系列音频语言模型" },
  "gama": { org: "University of Maryland", github: "https://github.com/Sreyan88/GAMA", note: "GAMA audio-language model", note_zh: "GAMA 音频语言模型" },
  "gama-it": { org: "University of Maryland", github: "https://github.com/Sreyan88/GAMA" },
  "ltu": { org: "CMU", github: "https://github.com/YuanGongND/ltu", note: "LTU audio understanding model", note_zh: "LTU 音频理解模型" },
  "ltu-as": { org: "CMU", hf: "speechbrain/speech-llm-LTU-AS-openasqa", github: "https://github.com/YuanGongND/ltu", paper: "https://arxiv.org/abs/2309.14405" },
  "musilingo": { org: "NUS", github: "https://github.com/zihaod/MusiLingo" },
  "m2ugen": { org: "USTC", hf: "M2UGen/M2UGen-MusicGen-small", paper: "https://arxiv.org/abs/2311.11255" },
  "pengi": { org: "Microsoft", github: "https://github.com/microsoft/Pengi", note: "Joint audio-text model", note_zh: "音频-文本联合模型" },
  "mullama": { org: "WavLab", note: "MuLLaMa audio-language model", note_zh: "MuLLaMa 音频语言模型" },
  "llama-3-ins-weak-cap": { org: "Meta", hf: "meta-llama/Meta-Llama-3-8B-Instruct", note: "Llama-3 + weak-caption cascade", note_zh: "Llama-3 + 弱 caption 级联" },
  "llama-3-ins-strong-cap": { org: "Meta", hf: "meta-llama/Meta-Llama-3-8B-Instruct", note: "Llama-3 + strong-caption cascade", note_zh: "Llama-3 + 强 caption 级联" },


  /* ------------------------------------------------ WorldSense / OmniBench / MMAU-Pro / OmniVideoBench */
  "bat": { hf: null, note: "Audio QA baseline; no public weights", note_zh: "音频问答基线，无公开权重" },
  "anygpt": { hf: null, org: "OpenGVLab", note: "AnyGPT any-to-any multimodal model", note_zh: "AnyGPT 多模态任意到任意生成模型" },
  "mellow": { hf: null, note: "Audio reasoning model; not hosted on HuggingFace", note_zh: "音频推理模型，未在 HuggingFace 托管" },
  "deepseek-vl-chat": { hf: null, org: "DeepSeek", homepage: "https://github.com/deepseek-ai/DeepSeek-VL", note: "DeepSeek-VL chat model", note_zh: "DeepSeek-VL 对话模型" },
  "cambrian": { org: "NYU VisionX", hf: "nyu-visionx/Cambrian-S-7B" },
  "internvl-2": { org: "OpenGVLab", hf: "OpenGVLab/InternVL2-8B", github: "https://github.com/OpenGVLab/InternVL" },
  "internvl2-5": { org: "OpenGVLab", hf: "OpenGVLab/InternVL2_5-8B", github: "https://github.com/OpenGVLab/InternVL" },
  "llama3-2": { org: "Meta", hf: "meta-llama/Llama-3.2-11B-Vision-Instruct" },
  "phi4-mm": { org: "Microsoft", hf: "microsoft/Phi-4-multimodal-instruct" },
  "minicpm-o": { org: "OpenBMB", hf: "openbmb/MiniCPM-o-2_6", github: "https://github.com/OpenBMB/MiniCPM-o" },
  "minicpm-o-2-6": { org: "OpenBMB", hf: "openbmb/MiniCPM-o-2_6", github: "https://github.com/OpenBMB/MiniCPM-o" },
  "vita": { org: "Nanjing University", hf: "VITA-MLLM/VITA", github: "https://github.com/VITA-MLLM/VITA" },
  "vita-1-5": { org: "Nanjing University", hf: "VITA-MLLM/VITA-1.5", github: "https://github.com/VITA-MLLM/VITA" },
  "qwen2-vl": { org: "Qwen", hf: "Qwen/Qwen2-VL-7B-Instruct", github: "https://github.com/QwenLM/Qwen2-VL" },
  "qwen2-vl-chat": { org: "Qwen", hf: "Qwen/Qwen2-VL-7B-Instruct", github: "https://github.com/QwenLM/Qwen2-VL" },
  "qwen-2-5-omni": { org: "Qwen", hf: "Qwen/Qwen2.5-Omni-7B", github: "https://github.com/QwenLM/Qwen2.5-Omni" },
  "qwen2-5-omni": { org: "Qwen", hf: "Qwen/Qwen2.5-Omni-7B", github: "https://github.com/QwenLM/Qwen2.5-Omni" },
  "qwen3-omni": { org: "Qwen", hf: "Qwen/Qwen3-Omni-30B-A3B-Instruct", github: "https://github.com/QwenLM/Qwen3-Omni" },
  "videollama-2": { org: "Alibaba DAMO", hf: "DAMO-NLP-SG/VideoLLaMA2-7B", github: "https://github.com/DAMO-NLP-SG/VideoLLaMA2" },
  "videollama2": { org: "Alibaba DAMO", hf: "DAMO-NLP-SG/VideoLLaMA2-7B", github: "https://github.com/DAMO-NLP-SG/VideoLLaMA2" },
  "llava-onevision": { org: "LLaVA Team", hf: "lmms-lab/LLaVA-OneVision-Qwen2-7B-ov", github: "https://github.com/LLaVA-VL/LLaVA-NeXT" },
  "nemotron3-nano-omni": { org: "NVIDIA", hf: "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-BF16" },
  "salmonn-13b": { org: "Tsinghua University", hf: "tsinghua-ee/SALMONN", github: "https://github.com/bytedance/SALMONN" },
  "salmonn-7b": { org: "Tsinghua University", hf: "tsinghua-ee/SALMONN-7B", github: "https://github.com/bytedance/SALMONN" },
  "kimi-audio": { org: "Moonshot AI", hf: "moonshotai/Kimi-Audio-7B-Instruct" },
  "kimi-audio-7b-instruct": { org: "Moonshot AI", hf: "moonshotai/Kimi-Audio-7B-Instruct" },
  "r1-aqa": { org: "CMU", hf: "mispeech/r1-aqa" },
  "desta2": { org: "NTU", hf: "DeSTA-ntu/DeSTA2.5-Audio-Llama-3.1-8B" },
  "desta2-5-audio": { org: "NTU", hf: "DeSTA-ntu/DeSTA2.5-Audio-Llama-3.1-8B" },

  /* closed API families that must never borrow an unrelated repo */
  "gemini-1-5-pro": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-5-flash-thinking": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-5-flash-no-thinking": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-2-5-pro-adaptive-thinking": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-3-pro-preview": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-3-flash-preview": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-3-5-flash": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-3-6-flash": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gemini-3-7-flash": { hf: null, org: "Google DeepMind", homepage: "https://deepmind.google/models/gemini/" },
  "gpt-4v-0409": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/gpt-4v-system-card/" },
  "gpt-4v-preview": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/gpt-4v-system-card/" },
  "gpt4-o-0806": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/" },
  "gpt4-o-mini": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/gpt-4o-mini-advancing-cost-efficient-intelligence/" },
  "gpt-audio": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/" },
  "gpt4o-audio": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/" },
  "gpt4o-mini-audio": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/" },
  "claude-3-5-sonnet": { hf: null, org: "Anthropic", homepage: "https://www.anthropic.com/claude" },
  "reka-core-20240501": { hf: null, org: "Reka AI", homepage: "https://www.reka.ai/" },
  "doubao-seed-2-0-lite-0428": { hf: null, org: "ByteDance", homepage: "https://www.volcengine.com/product/doubao" },

  /* caption-pipeline ablations (no weights of their own) */
  "caption-gpt4o": { hf: null, org: "OpenAI", homepage: "https://openai.com/index/hello-gpt-4o/", note: "GPT-4o captions + LLM cascade", note_zh: "GPT-4o 生成描述 + LLM 级联" },
  "captions-qwen235b-a22b": { hf: null, org: "Qwen", homepage: "https://qwen.ai/", note: "Qwen3-VL-235B captions + LLM cascade", note_zh: "Qwen3-VL-235B 生成描述 + LLM 级联" },

  /* Unified-IO 2 has no public HuggingFace repo */
  "unified-io-2-l": { hf: null, org: "Allen AI", github: "https://github.com/allenai/unified-io-2" },
  "unified-io-2-xl": { hf: null, org: "Allen AI", github: "https://github.com/allenai/unified-io-2" },
  "unified-io-2-xxl": { hf: null, org: "Allen AI", github: "https://github.com/allenai/unified-io-2" },
  "unifiedio2-large": { hf: null, org: "Allen AI", github: "https://github.com/allenai/unified-io-2" },
  "unifiedio2-xlarge": { hf: null, org: "Allen AI", github: "https://github.com/allenai/unified-io-2" },
  "unifiedio2-xxlarge": { hf: null, org: "Allen AI", github: "https://github.com/allenai/unified-io-2" },
  "onellm": { hf: null, org: "CUHK / Shanghai AI Lab", note: "OneLLM multimodal alignment model", note_zh: "OneLLM 多模态对齐模型" },

  /* new baselines */
  "random-choice": { org: "Random baseline", org_zh: "随机基线", skip: true },

  /* ------------------------------------------------------------ EmbSpatial models */
  "blip2": { org: "Salesforce", hf: "Salesforce/blip2-opt-2.7b", github: "https://github.com/salesforce/LAVIS", paper: "https://arxiv.org/abs/2301.12597" },
  "instructblip": { org: "Salesforce", hf: "Salesforce/instructblip-flan-t5-xl", github: "https://github.com/salesforce/LAVIS", paper: "https://arxiv.org/abs/2305.06500" },
  "cheetor": { org: "Zhejiang University", note: "Cheetor spatial-understanding VLM", note_zh: "Cheetor 空间理解 VLM" },
  "lynx": { org: "PatFig", note: "Lynx vision-language model", note_zh: "Lynx 视觉语言模型" },
  "mplugowl": { org: "Alibaba", hf: "MAGAer13/mplug-owl-llama-7b", github: "https://github.com/X-PLUG/mPLUG-Owl" },
  "imagebindllm": { org: "HKU", hf: "Cxxs/ImageBind-LLM" },
  "shikra": { org: "Microsoft Research", hf: "shikras/shikra-7b-delta-v1", github: "https://github.com/shikras/shikra" },
  "minigpt4": { org: "Vision-CAIR", hf: "Vision-CAIR/MiniGPT-4", github: "https://github.com/Vision-CAIR/MiniGPT-4" },
  "minigpt-v2": { org: "Vision-CAIR", hf: null, github: "https://github.com/Vision-CAIR/MiniGPT-4" },
  "llava-1-6": { org: "Microsoft Research", hf: "llava-hf/llava-v1.6-mistral-7b-hf", github: "https://github.com/haotian-liu/LLaVA", paper: "https://arxiv.org/abs/2310.03744" },
};

export function mergeOverrides() {
  return OVERRIDES;
}
