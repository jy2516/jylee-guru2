import Image from 'next/image'
import { LinkButton } from './link-button'
import { StackHero } from './interest-stack'
import { ProjectMedia, type ProjectImage } from './project-media'
import { SpotlightSurface } from './spotlight-surface'

const introLines = [
  '안녕하세요.',
  '학교에서 컴퓨터와 경제학을 공부하고 있으며, 논문만 쓰면 졸업합니다.',
  '최근 SABR에 가입했고, 요즘 취미는 야구 기록 분석입니다.',
  '언제나 모험을 꿈꾸며 소설, 영화, 전시처럼 다양한 해석이 나올 수 있는 콘텐츠를 즐겨 봅니다.',
  '세상의 모든 아름답고 귀여운 것들, 특히 아이돌과 게임을 좋아합니다.',
]

const profileMeta = [
  { label: '학력 및 전공', lines: ['서울여자대학교', '정보보호학과(22학번), 경제학과 복수전공'] },
  { label: '자격증', lines: ['정보처리기사, 운전면허(2종 보통)'] },
]

const interests = [
  {
    emoji: '⚾',
    title: '야구',
    desc: '해외 야구 리그들과 달리 KBO는 세부 기록을 공개하지 않습니다. 이 점이 참 아쉽지만, 있는 데이터로 이것저것 해 보고 있습니다.',
  },
  {
    emoji: '📈',
    title: '경제',
    desc: '현재의 자본주의와 금융 시스템이 언제까지 유지될 수 있을지, 또 어떻게 변화하고 있는지 공부해 보고 싶습니다.',
  },
  {
    emoji: '🤖',
    title: 'AI 관련 이슈',
    desc: '기술 자체에도 관심이 있지만, 기술 발전으로 사회와 문화가 어떻게 변화할지 궁금합니다.',
  },
]

const valueLines = [
  '탄생과 죽음 사이에 그저 몇 년 정도 숨 쉬는 게 자연의 이치라고 생각합니다.',
  '세상 모든 일을 그냥 재미로 하면서 살고 있습니다.',
  '영화 <매트릭스>를 아주 어렸을 때 본 덕분에 낙관적 허무주의를 가지게 되었습니다.',
  '다만 일을 진행할 때는 목적과 방향성을 설정하는 것을 중요하게 생각합니다.',
  '진행하다 보면 바뀌는 것은 당연하겠지만, 지금 하는 일을 통해 무엇을 얻고 싶은지는 명확히 하려고 합니다.',
  '팀에서는 어떤 역할이든 가리지 않고, 맡은 일을 책임감 있게 해내기 위해 노력합니다.',
]

type Project = {
  title: string
  period: string
  desc: string
  link?: { href: string; label: string }
  images?: ProjectImage[]
}

const projects: Project[] = [
  {
    title: '(팀) PBL 프로젝트',
    period: '2026년 3월부터 현재까지',
    desc: '청소년을 위한 LLM 가드레일(터주) 설계 및 국어학에 기반한 자연어 처리 연구',
    link: { href: 'https://pbl.swu.ac.kr/project/63', label: '프로젝트 보기' },
    images: [
      { src: '/images/projects/pbl.jpg', alt: 'PBL 프로젝트 포스터', width: 2000, height: 2822, isDocument: true },
    ],
  },
  {
    title: '(팀) 수협은행 리스크관리그룹 HOUSE VIEW 기사 작성',
    period: '2026년 11월부터 12월까지',
    desc: '은행이 자체 개발한 미국 경기 침체 모델을 활용한 분석',
    images: [
      {
        src: '/images/projects/suhyup.jpg',
        alt: '수협은행 HOUSE VIEW에 실린 기사',
        width: 1179,
        height: 1666,
        isDocument: true,
      },
    ],
  },
  {
    title: '(개인) KBO 기록 수집 및 분석 사이트 개발',
    period: '2026년 12월부터 현재까지',
    desc: '한국 프로야구 10개 구단의 팀·선수 기록을 쉽게 찾아볼 수 있는 모바일 웹사이트 개발',
    link: { href: 'https://qrunkbo.com', label: '큐런 바로가기' },
    images: [
      { src: '/images/projects/qrun-player.jpg', alt: 'Qrun 선수 기록 화면', width: 1179, height: 2295 },
      { src: '/images/projects/qrun-home.jpg', alt: 'Qrun 홈 화면', width: 1179, height: 2337 },
    ],
  },
]

export function ProfileSection() {
  return (
    <section className="section" id="profile">
      <div className="hero">
        <StackHero />
        <div className="hero-text">
          <Image
            src="/images/profile.webp"
            alt="이정연 증명사진"
            width={425}
            height={567}
            sizes="120px"
            loading="eager"
            className="hero-photo"
          />
          <h1 className="hero-name">이정연</h1>
          <p className="hero-intro">
            {introLines.map((line) => (
              <span key={line} className="hero-line">
                {line}
              </span>
            ))}
          </p>
        </div>
      </div>
      <dl className="meta-list">
        {profileMeta.map(({ label, lines }) => (
          <div className="meta-row" key={label}>
            <dt className="meta-label">{label}</dt>
            <dd className="meta-value">
              {lines.map((line) => (
                <span key={line} className="meta-line">
                  {line}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function InterestsSection() {
  return (
    <section className="section" id="interests">
      <h2 className="section-title">관심사 및 가치관</h2>
      <div className="grid-3">
        {interests.map(({ emoji, title, desc }) => (
          <SpotlightSurface key={title} className="card has-emoji">
            <span className="card-emoji" aria-hidden="true">
              {emoji}
            </span>
            <h3 className="card-title">{title}</h3>
            <p className="card-desc">{desc}</p>
          </SpotlightSurface>
        ))}
      </div>
      <SpotlightSurface as="div" className="value-box">
        <span className="value-label">나의 가치관</span>
        <p className="value-text">
          {valueLines.map((line) => (
            <span key={line} className="value-line">
              {line}
            </span>
          ))}
        </p>
      </SpotlightSurface>
    </section>
  )
}

export function ProjectsSection() {
  return (
    <section className="section" id="projects">
      <h2 className="section-title">최근 프로젝트 및 활동</h2>
      <div className="grid-3">
        {projects.map(({ title, period, desc, link, images }) => (
          <SpotlightSurface key={title} className="card">
            {images && <ProjectMedia images={images} />}
            <h3 className="card-title">{title}</h3>
            <span className="card-period">{period}</span>
            <p className="card-desc">{desc}</p>
            {link && (
              <div className="btn-row">
                <LinkButton href={link.href} label={link.label} />
              </div>
            )}
          </SpotlightSurface>
        ))}
      </div>
    </section>
  )
}

export function ContactSection() {
  return (
    <section className="section" id="contact">
      <h2 className="section-title">연락 및 링크</h2>
      <div className="btn-row">
        <LinkButton href="mailto:swu22138@gmail.com" label="swu22138@gmail.com" />
        <LinkButton href="https://github.com/jy2516" label="GitHub 페이지" variant="outline" />
      </div>
    </section>
  )
}
