import DevStudio from '@/components/sections/DevStudio';
import Research from '@/components/sections/Research';
import People from '@/components/sections/People';
import Darkroom from '@/components/sections/Darkroom';
import CandidMe from '@/components/sections/CandidMe';
import Contact from '@/components/sections/Contact';
import Footer from '@/components/ui/Footer';

export default function Home() {
  return (
    <>
      <DevStudio />
      <Research />
      <People />
      <Darkroom />
      <CandidMe />
      <Contact />
      <Footer />
    </>
  );
}
