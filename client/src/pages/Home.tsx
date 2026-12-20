import { Navbar } from "@/components/layout/Navbar";
import { NewsletterForm } from "@/components/NewsletterForm";
import { Button } from "@/components/ui/button";
import heroTexture from "@assets/image_1768894056469.png";
import student1 from "@assets/student1_1768894056469.png";
import student2 from "@assets/student2_1768894056469.png";
import student3 from "@assets/student3_1768894056470.png";
import logoImg from "@assets/final_logo.png";
import heroImage from "@assets/hero_image.png";
import uni1 from "@assets/uni1.png";
import uni2 from "@assets/uni2.png";
import uni3 from "@assets/uni3.png";
import uni4 from "@assets/uni4.png";
import uni5 from "@assets/uni5.png";
import uni6 from "@assets/uni6.png";
import uni7 from "@assets/uni7.png";
import uni8 from "@assets/uni8.png";
import uni10 from "@assets/uni10.png";
import uni11 from "@assets/uni11.png";
import uni12 from "@assets/uni12.png";
import uni13 from "@assets/uni13.png";
import uni14 from "@assets/uni14.png";
import {
  ArrowRight,
  CheckCircle2,
  PlayCircle,
  Star,
  ShieldCheck,
} from "lucide-react";
import { motion } from "framer-motion";

export default function Home() {
  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 },
  };

  const staggerContainer = {
    animate: {
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  return (
    <div className="min-h-screen bg-background font-body text-gray-900 selection:bg-secondary/30">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden hero-gradient">
        {/* Background Texture Overlay */}
        <div
          className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: `url(${heroTexture})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center justify-center text-center">
            {/* Hero Text Content - Centered */}
            <motion.div
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              className="max-w-4xl mx-auto"
            >
              <motion.div
                variants={fadeInUp}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/5 border border-primary/10 text-primary font-semibold text-sm mb-6"
              >
                <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse"></span>
                Enrollment for 2027 Now Open
              </motion.div>

              <motion.h1
                variants={fadeInUp}
                className="text-5xl lg:text-7xl font-bold tracking-tight text-gray-900 mb-6 font-heading leading-[1.1]"
              >
                Begin your journey <br className="hidden lg:block" />
                into{" "}
                <span className="text-primary relative inline-block">
                  medicine
                  <svg
                    className="absolute w-full h-3 -bottom-1 left-0 text-secondary opacity-50 -z-10"
                    viewBox="0 0 100 10"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 5 Q 50 10 100 5"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                    />
                  </svg>
                </span>
                .
              </motion.h1>

              <motion.p
                variants={fadeInUp}
                className="text-xl text-gray-600 mb-10 leading-relaxed max-w-2xl mx-auto"
              >
                From mastering the GAMSAT to securing Graduate-Entry Medicine
                offers, SmashMed supports you through every stage of
                preparation.
              </motion.p>

              <motion.div
                variants={fadeInUp}
                className="flex flex-col sm:flex-row gap-4 justify-center"
              >
                <Button className="h-14 px-8 text-lg bg-primary hover:bg-primary/90 text-white rounded-xl shadow-xl shadow-primary/25 transition-all hover:scale-105 active:scale-95 font-semibold">
                  Explore GAMSAT courses
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
                <Button
                  variant="outline"
                  className="h-14 px-8 text-lg border-2 border-gray-200 hover:border-primary/50 hover:bg-primary/5 text-gray-700 hover:text-primary rounded-xl font-semibold transition-all"
                >
                  View expert guidance
                </Button>
              </motion.div>

              <motion.div
                variants={fadeInUp}
                className="mt-10 flex items-center justify-center gap-6 text-sm text-gray-500 font-medium"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-primary" />
                  <span>Expert-verified Content</span>
                </div>
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 text-primary" />
                  <span>4.9/5 Student Rating</span>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Feature Image Section */}
      <section className="py-16  bg-white">
        <div className="max-w-10xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-center">
          <div className="w-[90%]">
            <img
              src={heroImage}
              alt="Medical education"
              className="w-full h-[450px] rounded-2xl shadow-xl object-cover"
            />
          </div>
        </div>
      </section>

      {/* Platform Showcase Section */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Heading */}
          <div className="text-center mb-20">
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold font-heading text-gray-900 mb-4 leading-tight">
              SmashMed — Specialist GAMSAT Preparation
            </h2>
            <p className="text-3xl md:text-4xl lg:text-5xl font-heading text-gray-400">
              Prepare with clarity. Perform with confidence.
            </p>
          </div>

          {/* Content Grid */}
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left side - Device Mockups */}
            <div className="relative flex items-center justify-center scale-75">
              {/* Desktop mockup */}
              <div className="relative z-10 bg-gray-100 rounded-2xl shadow-2xl p-3 w-full max-w-md border-4 border-gray-800">
                <div className="bg-white rounded-lg p-6 h-48 flex items-center justify-center">
                  <div className="text-center space-y-3">
                    <div className="text-4xl">📚</div>
                    <h3 className="text-xl font-bold text-gray-900">
                      GAMSAT Practice
                    </h3>
                    <p className="text-sm text-gray-600">
                      Comprehensive study materials and practice questions
                    </p>
                  </div>
                </div>
              </div>

              {/* Mobile mockup */}
              <div className="absolute -right-8 bottom-0 z-20 bg-gray-900 rounded-[2rem] shadow-2xl p-1 w-40 border-2 border-gray-900">
                <div className="bg-white rounded-[1.5rem] overflow-hidden h-80">
                  <div className="bg-primary text-white p-3 text-xs font-semibold">
                    Practice
                  </div>
                  <div className="p-3 space-y-2">
                    {[
                      {
                        icon: "📖",
                        name: "Section I Reasoning",
                        progress: "75%",
                      },
                      {
                        icon: "✍️",
                        name: "Section II Writing",
                        progress: "60%",
                      },
                      {
                        icon: "🔬",
                        name: "Section III Science",
                        progress: "85%",
                      },
                      { icon: "📊", name: "Mock Exams", progress: "45%" },
                    ].map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-lg">{item.icon}</span>
                        <div className="flex-1">
                          <p className="text-[10px] font-medium text-gray-900">
                            {item.name}
                          </p>
                          <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                            <div
                              className="bg-primary h-1 rounded-full"
                              style={{ width: item.progress }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Decorative elements */}
              <div className="absolute -left-12 top-20 w-20 h-20 bg-blue-100 rounded-2xl transform rotate-12 z-0" />
              <div className="absolute -left-6 top-32 w-12 h-12 bg-red-200 rounded-full z-0" />
            </div>

            {/* Right side - GAMSAT Card */}
            <div className="flex justify-center md:justify-end">
              <div className="space-y-6">
                <h3 className="text-5xl font-bold text-gray-900 font-heading">
                  GAMSAT
                </h3>
                <p className="text-lg text-gray-600 leading-relaxed max-w-md">
                  Prepare with the world's most trusted GAMSAT practice
                  platform.
                </p>
                <Button className="h-12 px-8 text-base bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-xl font-semibold transition-all border border-gray-300">
                  View GAMSAT course
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Student Reviews Section */}
      <section className="py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold font-heading text-gray-900 mb-4">
              Trusted by over 1,500 students since 2022
            </h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto font-body">
              Including multiple top-1% GAMSAT scorers and successful medical
              school applicants.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                text: '"SmashMed was my ',
                highlight: "main method of preparation for the GAMSAT.",
                text2:
                  ' The resources were structured, high-yield, and forced me to think the way the exam actually tests. It helped me reach a score I was genuinely proud of and confident applying with."',
                author: "Daniel P.",
                sub: "Graduate Entry Medicine Applicant",
                image: student1,
              },
              {
                text: "\"SmashMed didn't just give me practice questions — ",
                highlight: "it gave me a clear strategy.",
                text2:
                  ' The explanations and tutor guidance helped me target my weaknesses efficiently, and ultimately secure multiple interview offers."',
                author: "Aisha M.",
                sub: "Multiple Interview Offers",
                image: student2,
              },
              {
                text: '"SmashMed played a major role in ',
                highlight:
                  "helping me perform in the top percentile of the GAMSAT.",
                text2:
                  ' The depth of reasoning in the questions and feedback was unlike anything else I used, and it translated directly into exam-day confidence."',
                author: "Aditya M.",
                sub: "Top Percentile GAMSAT Score",
                image: student3,
              },
            ].map((review, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full"
              >
                <div className="flex gap-1 mb-6">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="w-5 h-5 fill-yellow-400 text-yellow-400"
                    />
                  ))}
                </div>
                <p className="text-gray-700 leading-relaxed mb-8 flex-grow text-base">
                  {review.text}
                  <span className="bg-yellow-200/60 px-1 font-medium">
                    {review.highlight}
                  </span>
                  {review.text2}
                </p>
                <div className="flex items-center gap-4 pt-6 border-t border-gray-100">
                  <img
                    src={review.image}
                    alt={review.author}
                    className="w-14 h-14 rounded-full object-cover border-2 border-gray-100"
                  />
                  <div>
                    <p className="font-bold text-gray-900">{review.author}</p>
                    <p className="text-sm text-gray-500">{review.sub}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* University Outcomes Carousel */}
          <div className="mt-20">
            <div className="mb-12 text-center">
              <h3 className="text-xl font-bold text-gray-400 font-heading uppercase tracking-widest">
                Our students receive offers from leading medical schools
              </h3>
            </div>

            <div className="relative w-[90%] mx-auto overflow-hidden">
              {/* Left fade overlay */}
              <div className="absolute left-0 top-0 bottom-0 w-32 bg-gradient-to-r from-gray-50 to-transparent z-10 pointer-events-none" />
              {/* Right fade overlay */}
              <div className="absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-gray-50 to-transparent z-10 pointer-events-none" />

              <div className="flex">
                <motion.div
                  className="flex gap-8 items-center px-12"
                  animate={{ x: [0, -2400] }}
                  transition={{
                    duration: 50,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                >
                  {[
                    { name: "University of Melbourne", logo: uni1 },
                    { name: "Monash University", logo: uni2 },
                    { name: "Deakin University", logo: uni3 },
                    { name: "University of Wollongong", logo: uni4 },
                    { name: "University of Sydney", logo: uni5 },
                    { name: "Notre Dame Australia", logo: uni6 },
                    { name: "University of Queensland", logo: uni7 },
                    { name: "Griffith University", logo: uni8 },
                    { name: "University of Western Australia", logo: uni11 },
                    { name: "University of Auckland", logo: uni12 },
                    { name: "University of Liverpool", logo: uni13 },
                    { name: "University of Dundee", logo: uni14 },
                  ].map((uni, i) => (
                    <div
                      key={i}
                      className="flex flex-col items-center gap-3 min-w-[140px]"
                    >
                      <div className="w-20 h-20 flex items-center justify-center p-2">
                        <img
                          src={uni.logo}
                          alt={uni.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <p className="text-sm font-medium text-gray-600 text-center whitespace-normal max-w-[140px]">
                        {uni.name}
                      </p>
                    </div>
                  ))}
                  {/* Duplicate for seamless loops */}
                  {[
                    { name: "University of Melbourne", logo: uni1 },
                    { name: "Monash University", logo: uni2 },
                    { name: "Deakin University", logo: uni3 },
                    { name: "University of Wollongong", logo: uni4 },
                    { name: "University of Sydney", logo: uni5 },
                    { name: "Notre Dame Australia", logo: uni6 },
                    { name: "University of Queensland", logo: uni7 },
                    { name: "Griffith University", logo: uni8 },
                    { name: "University of Western Australia", logo: uni11 },
                    { name: "University of Auckland", logo: uni12 },
                    { name: "University of Liverpool", logo: uni13 },
                    { name: "University of Dundee", logo: uni14 },
                  ].map((uni, i) => (
                    <div
                      key={`dup-${i}`}
                      className="flex flex-col items-center gap-3 min-w-[140px]"
                    >
                      <div className="w-20 h-20 flex items-center justify-center p-2">
                        <img
                          src={uni.logo}
                          alt={uni.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <p className="text-sm font-medium text-gray-600 text-center whitespace-normal max-w-[180px]">
                        {uni.name}
                      </p>
                    </div>
                  ))}
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Authority Statement Banner */}

      {/* Features Grid */}
      <section className="py-32 bg-gradient-to-br from-gray-50 via-white to-primary/5 relative overflow-hidden">
        {/* Animated background elements */}
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            rotate: [0, 90, 0],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "linear",
          }}
          className="absolute top-20 -right-20 w-96 h-96 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            scale: [1, 1.3, 1],
            rotate: [0, -90, 0],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "linear",
          }}
          className="absolute -bottom-32 -left-32 w-96 h-96 bg-gradient-to-br from-secondary/10 to-primary/10 rounded-full blur-3xl"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-4xl mx-auto mb-20"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary font-semibold text-sm mb-6"
            >
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
              </span>
              Complete GAMSAT Coverage
            </motion.div>

            <h2 className="text-5xl md:text-6xl font-bold font-heading text-gray-900 mb-6 leading-tight">
              Everything you need to{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-600 to-secondary">
                succeed
              </span>
            </h2>
            <p className="text-xl text-gray-600 leading-relaxed">
              Our comprehensive curriculum covers all three sections of the
              GAMSAT with depth and precision, backed by expert tutors.
            </p>
          </motion.div>

          {/* <div className="grid lg:grid-cols-3 gap-8">
            {[
              {
                title: "Section I",
                subtitle: "Reasoning in Humanities",
                desc: "Master critical thinking and textual analysis with our evidence-based reasoning framework. Build skills in logic, argumentation, and interpretation.",
                icon: "📚",
                color: "from-blue-500 to-cyan-500",
                stats: "1,200+ Practice Questions",
                features: [
                  "Critical Reasoning",
                  "Text Analysis",
                  "Logic Puzzles",
                ],
              },
              {
                title: "Section II",
                subtitle: "Written Communication",
                desc: "Develop sophisticated academic writing with personalized essay feedback from medical school graduates. Learn structure, argumentation, and style.",
                icon: "✍️",
                color: "from-purple-500 to-pink-500",
                stats: "Expert Essay Reviews",
                features: [
                  "Essay Structure",
                  "Argumentative Writing",
                  "Style Development",
                ],
              },
              {
                title: "Section III",
                subtitle: "Reasoning in Sciences",
                desc: "Deep dive into biology, chemistry, and physics with university-level content. Master problem-solving and scientific reasoning.",
                icon: "🔬",
                color: "from-emerald-500 to-teal-500",
                stats: "2,500+ Science Questions",
                features: ["Biology", "Chemistry", "Physics"],
              },
            ].map((feature, idx) => (
              <div key={idx} className="group relative">
                <div className="absolute -inset-0.5 bg-gradient-to-r opacity-0 group-hover:opacity-100 rounded-3xl blur transition duration-500 group-hover:duration-200 from-primary via-purple-500 to-secondary" />

                <div className="relative bg-white rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-500 border border-gray-100 h-full flex flex-col">
                  <div className="relative mb-6">
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${feature.color} opacity-10 rounded-2xl blur-xl group-hover:opacity-20 transition-opacity`}
                    />
                    <div
                      className={`relative w-20 h-20 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center text-4xl shadow-lg group-hover:shadow-xl transition-shadow`}
                    >
                      {feature.icon}
                    </div>
                  </div>

                  <div className="flex-grow">
                    <h3 className="text-2xl font-bold text-gray-900 mb-1 group-hover:text-primary transition-colors">
                      {feature.title}
                    </h3>
                    <p className="text-sm font-semibold text-primary mb-4">
                      {feature.subtitle}
                    </p>
                    <p className="text-gray-600 leading-relaxed mb-6">
                      {feature.desc}
                    </p>

                    <div className="flex flex-wrap gap-2 mb-6">
                      {feature.features.map((item, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 bg-gray-50 text-gray-600 text-xs font-medium rounded-full border border-gray-200 group-hover:border-primary/30 group-hover:bg-primary/5 transition-colors"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-6 border-t border-gray-100 group-hover:border-primary/20 transition-colors">
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                    <span className="text-sm font-semibold text-gray-700">
                      {feature.stats}
                    </span>
                  </div>

                  <div className="absolute bottom-8 right-8 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowRight className="w-6 h-6 text-primary" />
                  </div>
                </div>
              </div>
            ))}
          </div> */}

          {/* Bottom CTA */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="text-center mt-16"
          >
            <Button className="h-14 px-8 text-lg bg-primary hover:bg-primary/90 text-white rounded-xl shadow-xl shadow-primary/25 transition-all hover:scale-105 active:scale-95 font-semibold">
              Explore All Courses
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <p className="text-sm text-gray-500 mt-4">
              Join 1,500+ students preparing with SmashMed
            </p>
          </motion.div>
        </div>
      </section>

      {/* Newsletter Section */}
      <section className="py-24 bg-background relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
        <div className="max-w-4xl mx-auto px-4 text-center relative z-10">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6 font-heading">
            Join the waitlist for our next intake
          </h2>
          <p className="text-gray-600 mb-10 max-w-2xl mx-auto text-lg">
            Get exclusive study tips, early access to new courses, and expert
            guidance delivered straight to your inbox.
          </p>
          <div className="flex justify-center">
            <NewsletterForm />
          </div>
          <p className="text-sm text-gray-400 mt-6">
            We respect your privacy. Unsubscribe at any time.
          </p>
        </div>
      </section>
    </div>
  );
}
