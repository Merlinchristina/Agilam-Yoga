import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SiteDataProvider } from './context/SiteDataContext';
import { PublicLayout } from './components/PublicLayout';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ProgramsPage } from './pages/ProgramsPage';
import { FounderPage } from './pages/FounderPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { GalleryPage } from './pages/GalleryPage';
import { BookClassPage } from './pages/BookClassPage';
import { ContactPage } from './pages/ContactPage';

export function App() {
  return (
    <BrowserRouter>
      <SiteDataProvider>
        <Routes>
          <Route
            path="/"
            element={
              <PublicLayout>
                <HomePage />
              </PublicLayout>
            }
          />
          <Route
            path="/about"
            element={
              <PublicLayout>
                <AboutPage />
              </PublicLayout>
            }
          />
          <Route
            path="/programs"
            element={
              <PublicLayout>
                <ProgramsPage />
              </PublicLayout>
            }
          />
          <Route
            path="/founder"
            element={
              <PublicLayout>
                <FounderPage />
              </PublicLayout>
            }
          />
          <Route
            path="/achievements"
            element={
              <PublicLayout>
                <AchievementsPage />
              </PublicLayout>
            }
          />
          <Route
            path="/gallery"
            element={
              <PublicLayout>
                <GalleryPage />
              </PublicLayout>
            }
          />
          <Route
            path="/book"
            element={
              <PublicLayout>
                <BookClassPage />
              </PublicLayout>
            }
          />
          <Route
            path="/contact"
            element={
              <PublicLayout>
                <ContactPage />
              </PublicLayout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SiteDataProvider>
    </BrowserRouter>
  );
}

export default App;
