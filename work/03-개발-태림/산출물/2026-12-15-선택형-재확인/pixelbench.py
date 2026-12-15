"""가짜 입력 전용. 설치된 로컬 가중치와 표준 Transformers 구현만 읽는다."""
import hashlib
import json
import os
from pathlib import Path
import signal
import sys
import time

os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
import torch
import transformers

folder = Path(sys.argv[1])
with (folder / "model.safetensors").open("rb") as f:
    digest = hashlib.file_digest(f, "sha256").hexdigest()
if digest != "9138aedab77c915e669ed268995b2ed485edc3112d9b3ba4f640057ce0617e59":
    raise ValueError("다른 모델입니다")
tokenizer = transformers.AutoTokenizer.from_pretrained(folder, local_files_only=True, trust_remote_code=False)
model = transformers.Qwen3VLForConditionalGeneration.from_pretrained(
    folder, local_files_only=True, use_safetensors=True, dtype=torch.bfloat16
).to("mps").eval()
print(json.dumps(dict(model="PixelBench-Qwen3-VL-2B-PRT", digest=digest, device="mps",
                      torch=torch.__version__, transformers=transformers.__version__)), flush=True)

def timeout(*_):
    raise TimeoutError("120초 초과")

signal.signal(signal.SIGALRM, timeout)
for job in json.load(sys.stdin):
    torch.manual_seed(42)
    signal.alarm(120)
    start = time.monotonic()
    messages = job["messages"]
    prefix = job.get("prefix", "")
    if prefix:
        messages.append({"role": "assistant", "content": prefix})
    tokens = tokenizer.apply_chat_template(messages, tokenize=True, add_generation_prompt=not prefix,
                                           continue_final_message=bool(prefix),
                                           return_tensors="pt").to("mps")
    with torch.inference_mode():
        output = model.generate(input_ids=tokens, attention_mask=torch.ones_like(tokens),
                                do_sample=False, max_new_tokens=job["limit"], use_cache=True)
    result = tokenizer.decode(output[0, tokens.shape[1]:], skip_special_tokens=True)
    signal.alarm(0)
    print(json.dumps(dict(id=job["id"], ms=round((time.monotonic()-start)*1000),
                          text=prefix + result), ensure_ascii=False), flush=True)
