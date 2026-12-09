import { Tags, Compass, BellRing } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import './AdminProduct.css';

export default function AdminProduct() {
  return <div className="admin-page">
    <SectionCard className="product-content-roadmap" title="Contenido del producto" subtitle="Áreas configurables de Verdia que el equipo debería poder mantener desde el CRM.">
      <div className="product-content-grid">
        <PlannedCapability icon={Tags} title="Categorías base" text="Administrar nombres y opciones que aparecen al organizar las finanzas." />
        <PlannedCapability icon={Compass} title="Onboarding y ayuda" text="Actualizar pasos de inicio, textos de orientación y respuestas de ayuda." />
        <PlannedCapability icon={BellRing} title="Mensajes del producto" text="Gestionar avisos y comunicaciones dentro de Verdia." />
      </div>
      <p className="product-roadmap-note">Estas herramientas aún no están disponibles en el CRM; por ahora esta sección solo identifica el alcance pendiente.</p>
    </SectionCard>
  </div>;
}
function PlannedCapability({ icon: Icon, title, text }) { return <article className="product-content-item"><span><Icon size={17}/></span><div><strong>{title}</strong><small>{text}</small><em>Por habilitar</em></div></article>; }
