# Source of the 18 urban design skills

Copied from https://github.com/abhinavbwj/urban-design-skills-claude at commit
666327bf1606b4a2b407e342d5fcc325629bb883 (MIT, see URBAN-DESIGN-SKILLS-LICENSE).

Changes made here:
- `masterplan-design`, `design-brief`: removed `disable-model-invocation`, so they load automatically.
- `urban-calculator`: removed `allowed-tools: Bash(python *)`, which pre-approved any Python command.
- `far_calculator.py`: refuses a footprint larger than the site.
- `block_optimizer.py`: warns when the target FAR is not achievable.
- `cost_estimator.py`: refuses negative numbers; accepts roads or utilities on their own.

`steel-buildings-sbc` is not from that source; it was written for this repository.
