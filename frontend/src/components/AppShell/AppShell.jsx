import {Outlet, useLocation, useNavigate} from 'react-router-dom';
import {useEffect, useState} from 'react';
import { CircleHelp } from 'lucide-react';
import Sidebar from '../Sidebar/Sidebar.jsx';
import Topbar from '../Topbar/Topbar.jsx';
import SecurityNotice from '../SecurityNotice/SecurityNotice.jsx';
import GuideTour from '../GuideTour/GuideTour.jsx';
import { DashboardPeriodContext } from '../../context/DashboardPeriodContext.jsx';
import { getSession } from '../../services/auth.js';
import './AppShell.css';

export default function AppShell(){
  const [open,setOpen]=useState(false);
  const [dashboardPeriodControl,setDashboardPeriodControl]=useState(null);
  const [guideOpen,setGuideOpen]=useState(false);
  const location=useLocation();
  const navigate=useNavigate();
  const isDashboard=location.pathname === '/inicio';

  useEffect(()=>{
    const user=getSession()?.user;
    if(!user?.id) return;
    const seenKey=`verdia.guide.v1.user.${user.id}.seen`;
    const activeKey=`verdia.guide.v1.user.${user.id}.active`;
    if(new URLSearchParams(location.search).get('guia') === '1') {
      sessionStorage.setItem(activeKey,'1');
      setGuideOpen(true);
      if(location.pathname !== '/inicio' || location.search) navigate('/inicio',{replace:true});
      return;
    }
    if(sessionStorage.getItem(activeKey) === '1') { setGuideOpen(true); return; }
    const createdAt=Date.parse(user.createdAt || '');
    const guideReleaseAt=Date.parse('2026-12-10T00:00:00-06:00');
    if(Number.isFinite(createdAt) && createdAt >= guideReleaseAt && !localStorage.getItem(seenKey)) {
      sessionStorage.setItem(activeKey,'1');
      setGuideOpen(true);
      if(location.pathname !== '/inicio') navigate('/inicio',{replace:true});
    }
  },[location.pathname,location.search,navigate]);

  const finishGuide=()=>{
    const user=getSession()?.user;
    if(user?.id) {
      localStorage.setItem(`verdia.guide.v1.user.${user.id}.seen`,'1');
      sessionStorage.removeItem(`verdia.guide.v1.user.${user.id}.active`);
    }
    setGuideOpen(false);
    if(location.pathname !== '/inicio') navigate('/inicio',{replace:true});
  };

  return (
    <DashboardPeriodContext.Provider value={setDashboardPeriodControl}>
    <div className="shell">
      <SecurityNotice />
      <Sidebar open={open} onClose={()=>setOpen(false)}/>
      <div className="shell-main">
        <div className="app-shell-fireflies" aria-hidden="true">
          <span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/>
          <span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/>
          <span/><span/><span/><span/><span/><span/><span/><span/>
          <span/><span/><span/><span/><span/><span/><span/><span/>
          <span/><span/><span/><span/><span/><span/><span/><span/>
        </div>
        {isDashboard && <Topbar onMenu={()=>setOpen(true)} dashboardPeriod={dashboardPeriodControl}/>}
        <main className="content">
          <Outlet context={{onMenu:()=>setOpen(true)}}/>
        </main>
      </div>
      {!guideOpen && <button className="guide-help-button" type="button" onClick={() => navigate('/inicio?guia=1')} aria-label="Ayuda: iniciar recorrido con Vera" title="Ayuda y recorrido con Vera"><CircleHelp size={20}/><span>Ayuda</span></button>}
      <GuideTour open={guideOpen} onFinish={finishGuide}/>
    </div>
    </DashboardPeriodContext.Provider>
  );
}
