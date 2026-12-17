module.exports = {
  apps: [
    // Expo (Metro + web)
    {
      name: 'examly-8081',
      cwd: './',
      script: 'node_modules/expo/bin/cli',
      args: 'start --port 8081',
      interpreter: 'C:/Program Files/nodejs/node.exe',
      env: { NODE_ENV: 'development' }
    },
    // Vercel serverless AI backend (needs `npm i -g vercel` + `vercel login`)
    {
      name: 'examly-api-3000',
      cwd: './server',
      script: 'cmd',
      args: '/c npx vercel dev --listen 3000',
      interpreter: 'none',
      env: { NODE_ENV: 'development' }
    }
  ]
}
