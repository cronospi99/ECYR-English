mkdir -p shots node_modules/.tmp
(node scripts/shot-conditionals-testimony.mjs > shots/covers.txt 2>&1; cp public/images/conditionals/testimony/*.webp shots/) &
(timeout 800 node scripts/test-conditionals-testimony-ui.mjs desktop slips menu > shots/ui1.txt 2>&1) &
(timeout 800 node scripts/test-conditionals-testimony-ui.mjs phone side tablet keyboard > shots/ui2.txt 2>&1) &
wait
SHOTS=shots SIZE=1366x768 QUALITY=medium timeout 600 node scripts/test-conditionals-testimony-ui.mjs scene:key > shots/ui3.txt 2>&1
SHOTS=shots QUALITY=low timeout 600 node scripts/test-conditionals-testimony-ui.mjs scenephone:bell lost > shots/ui4.txt 2>&1
cp node_modules/.tmp/testimony-*.png shots/ 2>/dev/null
cat shots/*.txt > shots/log.txt; cat shots/log.txt; true
