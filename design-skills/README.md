# Design skills

MESH's Design step makes three looks for every game, one from each of these public design
skills. They are copied here unchanged (only the files MESH uses), and
`scripts/build-design-skills.mjs` packs the parts that apply to a single game screen into the
guidance the MCP server gives the creator's AI (`get_design_kit`).

| Skill | By | Source | Licence | Copied from commit |
|---|---|---|---|---|
| `frontend-design/` Frontend Design | Anthropic | https://github.com/anthropics/skills (skills/frontend-design) | Apache 2.0, `frontend-design/LICENSE.txt` | c82f95bc9d46711013adb11f692bcd915f559ce0 |
| `impeccable/` Impeccable | Paul Bakaus | https://github.com/pbakaus/impeccable (.github/skills/impeccable) | Apache 2.0, `impeccable/LICENSE`, notices in `impeccable/NOTICE.md` | e27f603ee6259fd7a7bc1429b9006a1bb3f16bca |
| `hallmark/` Hallmark | Hallmark contributors (Together AI) | https://github.com/Nutlope/hallmark (skills/hallmark) | MIT, `hallmark/LICENSE` | 04977e15f3dfd6ee4b74c887dac3eb52665d6c92 |

What MESH changes: nothing in these files. The packed guidance is a selection of sections
(listed in the build script) with MESH's own notes around it: the skills' command-line scripts
don't run in a chat, so the notes tell the AI to skip those steps, and they describe the one
phone screen MESH asks for. For Hallmark, MESH deals one of its themes per round itself,
in place of its `theme.mjs deal` script.

To update a skill, copy the new files over these, update the commit above, and run
`npm run studio:build`.
