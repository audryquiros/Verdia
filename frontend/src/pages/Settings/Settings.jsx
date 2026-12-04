import { Palette, SlidersHorizontal } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import '../SimplePage.css';
import './Settings.css';

export default function Settings() {
  return (
    <div className="simple-page settings-page">
      <PageHeader />
      <div className="settings-cards">
        <SectionCard title="Preferencias generales">
          <div className="settings-option"><span className="settings-option-icon"><SlidersHorizontal size={19}/></span><div><strong>Experiencia de Verdia</strong><p>Las preferencias generales de uso se organizarán en esta sección.</p></div></div>
        </SectionCard>
        <SectionCard title="Apariencia">
          <div className="settings-option"><span className="settings-option-icon"><Palette size={19}/></span><div><strong>Modo de interfaz</strong><p>La configuración visual y las opciones de presentación estarán disponibles aquí.</p></div></div>
        </SectionCard>
      </div>
    </div>
  );
}
