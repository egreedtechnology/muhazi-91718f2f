import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Phone, TriangleAlert } from "lucide-react";
import PublicLayout from "@/components/layout/PublicLayout";
import SEOHead from "@/components/seo/SEOHead";
import { Button } from "@/components/ui/button";
import equipment from "@/assets/service-macro-checkup.webp.asset.json";

const questions = [
  { question: "Where is Muhazi Dental Clinic in Rwamagana?", answer: "Find us on the 2nd Floor, above the MTN Branch in Rwamagana, Eastern Province, Rwanda. Call +250 787 630 399 for directions before travelling." },
  { question: "Can I request emergency toothache treatment?", answer: "Yes. Call the clinic and describe your symptoms. Emergency patients are assessed according to severity and availability; an online request is not a confirmed appointment." },
  { question: "Should I wait if my face is swollen?", answer: "Toothache with cheek or jaw swelling needs urgent dental advice. Swelling around the eye or neck, or difficulty breathing, swallowing or speaking, requires immediate hospital emergency care." },
  { question: "Can patients visit from elsewhere in Eastern Province?", answer: "Patients travelling from Kayonza, Ngoma, Kirehe, Bugesera, Gatsibo or Nyagatare can contact our Rwamagana clinic to confirm an appointment and directions. This is our Rwamagana location, not a branch in each district." },
  { question: "Is the clinic open during Christmas and New Year?", answer: "Please call to confirm festive-season opening hours and dentist availability before you travel. Holiday appointments are not guaranteed." },
];

export default function LocalDentalCare() {
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebPage", "@id": "https://muhazidentalclinic.org/dental-clinic-rwamagana", name: "Dental Clinic in Rwamagana, Eastern Province, Rwanda", about: { "@type": "Dentist", name: "Muhazi Dental Clinic", url: "https://muhazidentalclinic.org", telephone: "+250787630399", address: { "@type": "PostalAddress", streetAddress: "2nd Floor, Above MTN Branch", addressLocality: "Rwamagana", addressRegion: "Eastern Province", addressCountry: "RW" } } },
        { "@type": "FAQPage", mainEntity: questions.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
      ],
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, []);

  return (
    <PublicLayout>
      <SEOHead title="Dental Clinic in Rwamagana & Emergency Toothache Care" description="Visit Muhazi Dental Clinic in Rwamagana, Eastern Province, Rwanda. Call for urgent toothache advice, dental appointments and directions above the MTN Branch." canonical="/dental-clinic-rwamagana" keywords="dental clinic in Rwamagana, emergency toothache treatment Rwamagana, dentist Eastern Province Rwanda, dental clinic Rwanda, tooth pain Rwamagana" />
      <section className="bg-muted py-10 md:py-14">
        <div className="container-custom max-w-4xl">
          <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground mb-6"><Link to="/" className="hover:text-primary">Home</Link><span className="mx-2">/</span>Dental care in Rwamagana</nav>
          <p className="text-primary font-semibold mb-3">Muhazi Dental Clinic · Eastern Province, Rwanda</p>
          <h1 className="font-heading text-3xl md:text-5xl font-bold leading-tight mb-5">Dental clinic in Rwamagana</h1>
          <p className="text-lg text-muted-foreground max-w-3xl">Toothache, a broken filling or a routine checkup? Contact our Rwamagana team for dental care and emergency toothache assessment, with treatment guided by your examination.</p>
          <div className="flex flex-wrap gap-3 mt-6">
            <Button asChild><a href="tel:+250787630399"><Phone className="mr-2 h-4 w-4" />Call the clinic</a></Button>
            <Button asChild variant="outline"><Link to="/book">Request an appointment<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
          <p className="text-sm text-muted-foreground mt-4">Urgent symptoms? Call rather than waiting for an online booking response.</p>
        </div>
      </section>
      <section className="container-custom max-w-4xl py-10 space-y-10">
        <div className="border-l-4 border-destructive bg-destructive/5 p-5" role="note">
          <h2 className="font-heading font-bold text-xl flex items-center gap-2 mb-2"><TriangleAlert className="h-5 w-5 shrink-0 text-destructive" />When to go straight to hospital</h2>
          <p>Seek immediate hospital emergency care for swelling around your eye or neck, or swelling that makes breathing, swallowing or speaking difficult. Do not wait for a dental appointment.</p>
        </div>
        <div>
          <h2 className="font-heading font-bold text-2xl mb-4">Emergency toothache treatment in Rwamagana</h2>
          <p className="text-muted-foreground mb-4">Severe or persistent tooth pain, pain when biting, fever, a bad taste or cheek swelling can need prompt assessment. Call <a href="tel:+250787630399" className="text-primary underline">+250 787 630 399</a> and explain when the pain started and whether you have swelling. Patients are prioritised by severity and availability.</p>
          <p className="text-muted-foreground">A dentist checks the cause before recommending treatment. Depending on the findings, care may include a filling, root canal treatment, drainage of an infection or extraction when a tooth cannot be saved. Antibiotics are not a replacement for treating the cause and are prescribed only when clinically indicated.</p>
          <Button asChild variant="link" className="px-0 mt-3 h-auto whitespace-normal text-left"><Link to="/blog/emergency-toothache-treatment-rwamagana-rwanda">Read our toothache first-steps guide<ArrowRight className="ml-2 h-4 w-4 shrink-0" /></Link></Button>
        </div>
        <figure>
          <img src={equipment.url} alt="Dental mirror and diagnostic instruments on a clinical tray" className="w-full aspect-[2/1] object-cover rounded-lg" loading="lazy" />
          <figcaption className="text-sm text-muted-foreground mt-2">Dental assessment helps identify the cause of pain before treatment is chosen.</figcaption>
        </figure>
        <div>
          <h2 className="font-heading font-bold text-2xl mb-4">Dental care for Rwamagana and Eastern Rwanda</h2>
          <p className="text-muted-foreground mb-4">Our clinic is in Rwamagana, Eastern Province. Whether you live locally or travel from Kayonza, Ngoma, Kirehe, Bugesera, Gatsibo or Nyagatare, contact us before your journey to confirm your visit.</p>
          <p className="text-muted-foreground">Explore our <Link to="/services" className="text-primary underline">dental services</Link>, including checkups, cleaning, fillings, root canal treatment and children's dental care. Meet our <Link to="/doctors" className="text-primary underline">dental team</Link> or read <Link to="/reviews" className="text-primary underline">patient reviews</Link>.</p>
        </div>
        <div className="border-y border-border py-8">
          <h2 className="font-heading font-bold text-2xl mb-4">Find Muhazi Dental Clinic</h2>
          <p className="flex items-start gap-2"><MapPin className="h-5 w-5 shrink-0 text-primary" />2nd Floor, Above MTN Branch, Rwamagana, Rwanda</p>
          <p className="text-muted-foreground mt-3">Call to confirm availability and directions, especially during Christmas and New Year. An online booking request requires staff confirmation.</p>
          <div className="flex flex-wrap gap-3 mt-5"><Button asChild variant="outline"><Link to="/contact">Contact and directions</Link></Button><Button asChild><a href="https://wa.me/250787630399" target="_blank" rel="noopener noreferrer">WhatsApp the clinic</a></Button></div>
        </div>
        <div>
          <h2 className="font-heading font-bold text-2xl mb-5">Questions about visiting the clinic</h2>
          <div className="divide-y divide-border">{questions.map(({ question, answer }) => <div key={question} className="py-5"><h3 className="font-heading font-semibold text-lg mb-2">{question}</h3><p className="text-muted-foreground">{answer}</p></div>)}</div>
        </div>
        <p className="text-sm text-muted-foreground">General information, not an individual diagnosis. Urgent symptom guidance: <a href="https://www.nhs.uk/symptoms/toothache/" target="_blank" rel="noopener noreferrer" className="text-primary underline">NHS toothache guidance</a>. Use local hospital emergency care in Rwanda, not UK emergency numbers.</p>
      </section>
    </PublicLayout>
  );
}