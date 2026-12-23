'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import Hero from '@/components/shared/Hero'
import SectionWrapper from '@/components/shared/SectionWrapper'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MapPin, Phone, Mail, Clock } from 'lucide-react'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import ContactForm, { CHURCH_EMAIL, ContactFormFromLink } from '@/components/contact/ContactForm'

export default function ContactPage() {
  return (
    <>
      <PageCmsOverlay slug="contact" position="top" />
      <Hero
        title="Contact Us"
        subtitle="We'd love to hear from you"
        height="medium"
      />

      <SectionWrapper>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-20">
          <div id="form" className="scroll-mt-6">
            <Suspense fallback={<ContactForm />}>
              <ContactFormFromLink />
            </Suspense>
          </div>

          {/* Contact Information */}
          <div className="space-y-12">
            <div className="space-y-4 text-center lg:text-left">
              <span className="text-gold-ink font-bold uppercase tracking-[0.2em] text-sm">Global Reach</span>
              <h2 className="text-4xl md:text-5xl font-black text-[#140152]">Reach Us Directly</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                { icon: MapPin, title: "Headquarters", info: "123 Church Street, Abuja, FCT, Nigeria" },
                { icon: Phone, title: "Phone Support", info: "+234 123 456 7890 \n +234 098 765 4321" },
                { icon: Mail, title: "Email Address", info: CHURCH_EMAIL },
                { icon: Clock, title: "Office Hours", info: "Mon-Fri: 9AM - 5PM \n Sun: Worship Services" }
              ].map((item, i) => (
                <Card key={i} className="group p-2 border-none shadow-xl shadow-gray-100 bg-white">
                  <CardHeader className="space-y-4">
                    <div className="w-14 h-14 bg-[#140152]/5 rounded-2xl flex items-center justify-center text-[#140152] group-hover:bg-[#f5bb00] transition-colors">
                      <item.icon className="w-7 h-7" />
                    </div>
                    <CardTitle className="text-[#140152] text-xl font-black group-hover:text-gold-ink transition-colors">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-[#140152]/60 font-medium whitespace-pre-line leading-relaxed">
                      {item.info}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="p-8 bg-[#140152] rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#f5bb00]/10 rounded-full -translate-y-16 translate-x-16 group-hover:scale-110 transition-transform duration-700" />
              <div className="relative z-10 space-y-4">
                <h3 className="text-2xl font-black text-[#f5bb00]">Prayer Request?</h3>
                <p className="text-white/80 font-medium leading-relaxed">
                  Do you have a specific prayer request? Our pastoral team is ready to pray with you.
                </p>
                <Button variant="light" size="sm" asChild className="rounded-full px-6">
                  <Link href="/prayer-request">Submit Request</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </SectionWrapper>

      {/* Map Section */}
      <SectionWrapper background="gray" padding="medium">
        <div className="aspect-[21/9] bg-white rounded-[3rem] shadow-2xl overflow-hidden border-8 border-white group">
          <div className="w-full h-full bg-gray-50 flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 grayscale opacity-20 bg-[url('https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?w=1200')] bg-cover" />
            <div className="relative z-10 text-center space-y-4">
              <div className="w-16 h-16 bg-[#140152] rounded-full flex items-center justify-center mx-auto shadow-2xl group-hover:scale-110 transition-transform duration-500">
                <MapPin className="text-white w-8 h-8" />
              </div>
              <p className="text-[#140152] font-black text-xl">Find Us in Abuja</p>
              <Button variant="outline" className="rounded-full border-[#140152]/10 hover:bg-[#140152] hover:text-white">Open in Google Maps</Button>
            </div>
          </div>
        </div>
      </SectionWrapper>
      <PageCmsOverlay slug="contact" position="bottom" />
    </>
  )
}