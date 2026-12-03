#!/bin/sh
# Builds extension.js from the parts in src/ (Roam loads extension.js).
cd "$(dirname "$0")"
cat src/a_core.js src/b_ops.js src/c_parts.js src/d_views.js src/e_events.js src/f_css.js > extension.js
echo 'export default { onload, onunload };' >> extension.js
