# 1. Remove everything except the Dockerfile and git history
find . -mindepth 1 -maxdepth 1 ! -name '.git' ! -name 'Dockerfile' -exec rm -rf {} +

# 2. Unzip the new code here (upload the zip into this folder first)
unzip AU-Skilling-Dashboard.zip
cp -r my-project/. .
rm -rf my-project AU-Skilling-Dashboard.zip

# 3. Check it builds, then push
npm install
npm run build
git add -A
git commit -m "New dashboard design with logos"
git push
