import {Outlet, useLocation} from 'react-router-dom';
import {useState} from 'react';
import Sidebar from '../Sidebar/Sidebar.jsx';
import Topbar from '../Topbar/Topbar.jsx';
import SecurityNotice from '../SecurityNotice/SecurityNotice.jsx';
import { DashboardPeriodContext } from '../../context/DashboardPeriodContext.jsx';
import './AppShell.css';

export default function AppShell(){
  const [open,setOpen]=useState(false);
  const [dashboardPeriodControl,setDashboardPeriodControl]=useState(null);
  const location=useLocation();
  const isDashboard=location.pathname === '/inicio';

  return (
    <DashboardPeriodContext.Provider value={setDashboardPeriodControl}>
    <div className="shell">
      <SecurityNotice />
      <Sidebar open={open} onClose={()=>setOpen(false)}/>
      <div className="shell-main">
        <div className="app-shell-fireflies" aria-hidden="true">
          <span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/>
          <span/><span/><span/><span/><span/><span/><span/><span/>
        </div>
        {isDashboard && <Topbar onMenu={()=>setOpen(true)} dashboardPeriod={dashboardPeriodControl}/>}
        <main className="content">
          <Outlet context={{onMenu:()=>setOpen(true)}}/>
        </main>
      </div>
    </div>
    </DashboardPeriodContext.Provider>
  );
}
