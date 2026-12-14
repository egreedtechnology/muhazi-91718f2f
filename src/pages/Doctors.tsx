import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Award,
  Calendar,
  ArrowRight
} from "lucide-react";
import PublicLayout from "@/components/layout/PublicLayout";
import SEOHead from "@/components/seo/SEOHead";

const Doctors = () => {
  const { data: doctors = [], isLoading, error, refetch } = useQuery({
    queryKey: ["public-staff"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("public_staff")
        .select("id, full_name, specialization, bio, avatar_url")
        .order("full_name");
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <PublicLayout>
      <SEOHead 
        title="Our Team | Muhazi Dental Clinic"
        description="Meet our experienced dental professionals at Muhazi Dental Clinic in Rwamagana, Rwanda. Expert care from qualified dentists."
        canonical="/doctors"
        keywords="dentist Rwamagana, dental experts Rwanda, Habineza Evode, dental team, Muhazi Dental"
      />
      {/* Hero Section */}
      <section className="section-padding bg-gradient-to-b from-muted to-background">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto text-center">
            <span className="text-primary font-semibold text-sm uppercase tracking-wider">Our Team</span>
            <h1 className="text-4xl sm:text-5xl font-heading font-bold mt-2 mb-6">
              Meet Our Clinic Team
            </h1>
            <p className="text-lg text-muted-foreground">
              Our team of experienced dental professionals is dedicated to providing 
              you with the highest quality care in a comfortable environment.
            </p>
          </div>
        </div>
      </section>

      {/* Doctors Grid */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          {isLoading && <p role="status" className="text-center text-muted-foreground">Loading our team…</p>}
          {error && (
            <div role="alert" className="text-center space-y-4">
              <p>We couldn't load our team. Please try again.</p>
              <Button variant="outline" onClick={() => refetch()}>Try again</Button>
            </div>
          )}
          {!isLoading && !error && doctors.length === 0 && (
            <p className="text-center text-muted-foreground">Please contact the clinic for team information.</p>
          )}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {doctors.map((doctor) => (
              <Card 
                key={doctor.id} 
                variant="elevated"
                className="overflow-hidden group"
              >
                <div className="aspect-[4/3] bg-gradient-to-br from-primary-light to-muted flex items-center justify-center">
                  <div className="w-32 h-32 rounded-full hero-gradient flex items-center justify-center text-5xl font-heading font-bold text-primary-foreground shadow-glow">
                    {doctor.full_name?.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                  </div>
                </div>
                <CardContent className="p-6 space-y-4">
                  <div>
                    <h2 className="font-heading font-bold text-xl">{doctor.full_name}</h2>
                  </div>
                  
                  {doctor.specialization && <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-primary shrink-0" />
                      <span>{doctor.specialization}</span>
                    </div>
                  </div>}

                  {doctor.bio && <p className="text-muted-foreground text-sm">{doctor.bio}</p>}

                  <Button variant="outline" className="w-full" asChild>
                    <Link to="/book">
                      Book an appointment
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Join Our Team */}
      <section className="section-padding bg-muted">
        <div className="container-custom">
          <Card variant="default" className="p-8 md:p-12 text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-heading font-bold mb-4">Join Our Team</h2>
            <p className="text-muted-foreground mb-6">
              We're always looking for talented dental professionals who share our 
              passion for patient care. If you're interested in joining our team, 
              we'd love to hear from you.
            </p>
            <Button variant="default" asChild>
              <Link to="/contact">
                Get in Touch
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          </Card>
        </div>
      </section>

      {/* CTA */}
      <section className="section-padding hero-gradient">
        <div className="container-custom text-center">
          <h2 className="text-3xl sm:text-4xl font-heading font-bold text-primary-foreground mb-4">
            Ready to Meet Our Team?
          </h2>
          <p className="text-primary-foreground/80 mb-8 max-w-xl mx-auto">
            Book an appointment today and experience the difference of personalized dental care.
          </p>
          <Button 
            size="lg" 
            className="bg-primary-foreground text-primary hover:bg-primary-foreground/90"
            asChild
          >
            <Link to="/book">
              <Calendar className="w-5 h-5" />
              Book Your Appointment
            </Link>
          </Button>
        </div>
      </section>
    </PublicLayout>
  );
};

export default Doctors;
