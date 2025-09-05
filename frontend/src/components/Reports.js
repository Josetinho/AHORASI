import React, { useState } from 'react';
import { TabView, TabPanel } from 'primereact/tabview';
import ReporteFletados from './ReporteFletados';
import RankingTrajes from './RankingTrajes';
import ReporteIngresos from './ReporteIngresos';

export default function Reports() {
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(120deg, #ffe6b8 0%, #e6b889 100%)',
        padding: '2.5rem 1.2rem',
      }}
    >
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <h2 style={{ textAlign: 'center', color: '#b22312', marginBottom: 18, fontWeight: 900, letterSpacing: .6 }}>
          Reportes
        </h2>

        <TabView activeIndex={activeIndex} onTabChange={e => setActiveIndex(e.index)}>
          <TabPanel header="Fletados">
            <ReporteFletados />
          </TabPanel>
          <TabPanel header="Ranking de trajes">
            <RankingTrajes />
          </TabPanel>
          <TabPanel header="Ingresos">
            <ReporteIngresos />
          </TabPanel>
        </TabView>
      </div>
    </div>
  );
}
