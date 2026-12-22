import React, { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import HeroSection from './components/HeroSection.jsx';
import CatalogSection from './components/CatalogSection.jsx';
import BookingSection from './components/BookingSection.jsx';
import ManageSection from './components/ManageSection.jsx';
import DeveloperProfile from './components/DeveloperProfile.jsx';
import Footer from './components/Footer.jsx';
import ChatWidget from './components/ChatWidget.jsx';
import { obtenerServicios } from './services/reservasService.js';
import { CLOSED_CATALOG } from './utils/scheduleUtils.js';

export default function App() {
  const [services, setServices] = useState(CLOSED_CATALOG);
  const [selectedServicioSlug, setSelectedServicioSlug] = useState('corte-cabello');
  const [prefill, setPrefill] = useState(null);
  const [prefillCode, setPrefillCode] = useState('');

  // Exclusión mutua de audio entre jingle y video promocional
  const [jinglePlaying, setJinglePlaying] = useState(false);
  const [videoSoundOn, setVideoSoundOn] = useState(false);

  useEffect(() => {
    obtenerServicios().then((data) => {
      if (Array.isArray(data) && data.length === 3) setServices(data);
    });
  }, []);

  // Soporte deep-link ?tab=gestionar&codigo=EFI-XXXXXX (solo prellena código)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('codigo');
    const tab = params.get('tab');
    if (code) setPrefillCode(code.toUpperCase());
    if (tab === 'gestionar') {
      setTimeout(() => {
        document.getElementById('gestionar')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, []);

  const handleToggleJingle = (next) => {
    setJinglePlaying(next);
    if (next) setVideoSoundOn(false);
  };

  const handleToggleVideoSound = (next) => {
    setVideoSoundOn(next);
    if (next) setJinglePlaying(false);
  };

  const handleSelectService = (slug) => {
    setSelectedServicioSlug(slug);
    setPrefill({ servicioSlug: slug });
    document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSuggestedBooking = ({ servicioSlug, fecha, horaInicio }) => {
    setSelectedServicioSlug(servicioSlug || 'corte-cabello');
    setPrefill({ servicioSlug, fecha, horaInicio });
    document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleJumpToManage = (code) => {
    setPrefillCode(code);
    document.getElementById('gestionar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const clearPrefill = useCallback(() => setPrefill(null), []);

  return (
    <div className="min-h-screen bg-carbon text-pergamino">
      <Navbar jinglePlaying={jinglePlaying} onToggleJingle={handleToggleJingle} />
      <main>
        <HeroSection videoSoundOn={videoSoundOn} onToggleVideoSound={handleToggleVideoSound} />
        <CatalogSection
          services={services}
          selectedSlug={selectedServicioSlug}
          onSelectService={handleSelectService}
        />
        <BookingSection
          services={services}
          prefill={prefill}
          onClearPrefill={clearPrefill}
          onJumpToManage={handleJumpToManage}
          onServiceChange={setSelectedServicioSlug}
        />
        <ManageSection services={services} prefillCode={prefillCode} />
        <DeveloperProfile />
      </main>
      <Footer />
      <ChatWidget
        selectedServicioSlug={selectedServicioSlug}
        onSuggestedBooking={handleSuggestedBooking}
      />
    </div>
  );
}
