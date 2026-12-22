import { InterestStack } from '@/components/interest-stack'
import { SideNav } from '@/components/side-nav'
import { ContactSection, InterestsSection, ProfileSection, ProjectsSection } from '@/components/sections'

export default function Page() {
  return (
    <div className="layout">
      <SideNav />
      <main className="main" id="top">
        <ProfileSection />
        <InterestsSection />
        <ProjectsSection />
        <ContactSection />
      </main>
      <InterestStack />
    </div>
  )
}
