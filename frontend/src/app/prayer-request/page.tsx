'use client'

import Hero from '@/components/shared/Hero'
import SectionWrapper from '@/components/shared/SectionWrapper'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import ContactForm from '@/components/contact/ContactForm'

export default function PrayerRequestPage() {
  return (
    <>
      <PageCmsOverlay slug="prayer-request" position="top" />
      <Hero
        title="Prayer Request"
        subtitle="Submit your prayer requests and let us join you in prayer"
        height="medium"
      />

      <SectionWrapper>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center max-w-6xl mx-auto">
          <div className="order-2 lg:order-1">
            <ContactForm kind="prayer" />
          </div>

          <div className="order-1 lg:order-2 space-y-8">
            <div className="relative h-[500px] rounded-[2.5rem] overflow-hidden shadow-2xl group">
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-110"
                style={{ backgroundImage: "url('https://images.unsplash.com/photo-1544427920-c49cc113ffbf?w=800')" }}
              />
              <div className="absolute inset-0 bg-[#140152]/60 mix-blend-multiply" />
              <div className="absolute inset-x-8 bottom-12 text-white text-center space-y-6">
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-3xl">🙏</span>
                </div>
                <h3 className="text-2xl font-black">Prayer Changes Things</h3>
                <p className="text-lg italic font-medium leading-relaxed opacity-90">
                  &ldquo;The prayer of a righteous person is powerful and effective.&rdquo;
                </p>
                <p className="text-[#f5bb00] font-bold uppercase tracking-widest text-sm">- James 5:16</p>
              </div>
            </div>

            <div className="bg-[#f5bb00]/10 p-8 rounded-3xl border border-[#f5bb00]/20 text-center">
              <h4 className="text-[#140152] font-black text-xl mb-2">Need Urgent Prayer?</h4>
              <p className="text-[#140152]/70 font-medium mb-4">You can also call our prayer line directly.</p>
              <div className="text-2xl font-black text-[#140152] tracking-wider">+234 123 456 7890</div>
            </div>
          </div>
        </div>
      </SectionWrapper>
      <PageCmsOverlay slug="prayer-request" position="bottom" />
    </>
  )
}