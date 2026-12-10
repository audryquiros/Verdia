import {Outlet, useLocation, useNavigate} from 'react-router-dom';
import {useEffect, useState} from 'react';
import Sidebar from '../Sidebar/Sidebar.jsx';
import Topbar from '../Topbar/Topbar.jsx';
import SecurityNotice from '../SecurityNotice/SecurityNotice.jsx';
import { DashboardPeriodContext } from '../../context/DashboardPeriodContext.jsx';
import { getSession } from '../../services/auth.js';
import './AppShell.css';

export default function AppShell(){
  const [open,setOpen]=useState(false);
  const [dashboardPeriodControl,setDashboardPeriodControl]=useState(null);
  const location=useLocation();
  const navigate=useNavigate();
  const isDashboard=location.pathname === '/inicio';

  useEffect(()=>{
    const user=getSession()?.user;
    if(!user?.id || location.pathname === '/guia') return;
    const createdAt=Date.parse(user.createdAt || '');
    const guideReleaseAt=Date.parse('2026-12-10T00:00:00-06:00');
    const seenKey=`verdia.guide.v1.user.${user.id}.seen`;
    if(Number.isFinite(createdAt) && createdAt >= guideReleaseAt && !localStorage.getItem(seenKey)) {
      navigate('/guia?bienvenida=1',{replace:true});
    }
  },[location.pathname,navigate]);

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
