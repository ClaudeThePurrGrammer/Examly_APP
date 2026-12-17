Start all services and open PM2 monitor.
```bash
cd "C:\Users\claud\Documents\GitHub\Examly_APP" && pm2 start ecosystem.config.cjs && start wt.exe -d "C:\Users\claud\Documents\GitHub\Examly_APP" pwsh -NoExit -c "pm2 monit"
```
