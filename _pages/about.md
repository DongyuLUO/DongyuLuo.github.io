---
permalink: /
title: ""
excerpt: ""
layout: home
author_profile: false
redirect_from:
  - /about/
  - /about.html
---

{% if site.google_scholar_stats_use_cdn %}
{% assign gsDataBaseUrl = "https://cdn.jsdelivr.net/gh/" | append: site.repository | append: "@" %}
{% else %}
{% assign gsDataBaseUrl = "https://raw.githubusercontent.com/" | append: site.repository | append: "/" %}
{% endif %}
{% assign url = gsDataBaseUrl | append: "google-scholar-stats/gs_data_shieldsio.json" %}

<section class="home-intro" id="about-me">
  <div class="home-intro__photo">
    <img src="images/me.png" alt="Dongyu Luo">
  </div>
  <div class="home-intro__content">
    <p class="home-intro__eyebrow">Robotics Researcher</p>
    <!-- <p class="home-intro__eyebrow">Incoming Ph.D. Student</p> -->
    <h1>Dongyu Luo</h1>
    <!--
    <p>
      I will be pursuing my Ph.D. at the National University of Singapore under the supervision of Prof.
      <a href="https://www.weiyuliu.com/">Weiyu Liu</a>.
    </p>
    -->
    <p>
      I am a robotics researcher at <strong>Sharpa</strong>, working closely with
      Prof. <a href="https://www.weiyuliu.com/">Weiyu Liu</a> and
      <a href="https://openreview.net/profile?id=~Kaifeng_Zhang1">Kaifeng Zhang</a> (Head of Academia)
      on dexterous manipulation and post-deployment policy adaptation. I received my
      Bachelor of Science in Decision Analytics (Top 3, First Class Honours) from
      <strong>The University of Hong Kong</strong>.
    </p>
    <p>
      I also work closely with the best mentors I could ever ask for,
      <a href="https://colinyu1.github.io/">Kelin Yu</a> and
      Prof. <a href="https://ruohangao.github.io/">Ruohan Gao</a>, at the
      Multisensory Machine Intelligence Lab at the <strong>University of Maryland</strong>.
      Previously, I conducted research at the <strong>Shanghai Artificial Intelligence Laboratory</strong>,
      and I am deeply grateful to
      Dr. <a href="https://scholar.google.com/citations?user=TJ4ihdkAAAAJ&amp;hl=en">Shixiang Tang</a>
      and Prof. <a href="https://scholar.google.com/citations?user=pw_0Z_UAAAAJ&amp;hl=en">Wanli Ouyang</a>
      for introducing me to research and guiding me through the early stages of my academic journey.
    </p>
    <p>
      My research interests primarily focus on <strong>Multisensory Intelligence</strong>,
      <strong>Tactile Sensing</strong>, and <strong>Dexterous Robot Learning</strong>.
    </p>
    <p>
      I am always excited to connect and collaborate with people from diverse
      backgrounds. If you are interested in my work, feel free to reach out.
    </p>
    <div class="home-links" aria-label="Profile links">
      <a href="mailto:lewisluo@connect.hku.hk">Email</a>
      <a href="files/Dongyu_Luo_CV.pdf">CV</a>
      <a href="https://scholar.google.com/citations?user=NHxZZQ0AAAAJ&hl=en&oi=ao">Google Scholar</a>
      <a href="https://www.linkedin.com/in/dongyu-luo-911a4724b/">LinkedIn</a>
      <a href="https://x.com/lewisluo49?s=21&t=Gyyr18zy2nITBEm85DNWxQ">X</a>
    </div>
  </div>
</section>

<section class="home-section" id="publications">
  <div class="home-section__header">
    <h2>Publications</h2>
  </div>

  <article class="publication">
    <div class="publication__media">
      <video autoplay loop muted playsinline preload="metadata" aria-label="Upaya policy adaptation teaser video">
        <source src="assets/videos/upaya_teaser.mp4" type="video/mp4">
      </video>
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--review">Under Review</span>
      </div>
      <h3>Upaya: Reinforcement Learning from Hands-On Human Help</h3>
      <p>
        <strong>Dongyu Luo*</strong>, Xu Shi*, Wensi Huang,
        <a href="https://www.weiyuliu.com/">Weiyu Liu</a>,
        <a href="https://openreview.net/profile?id=~Kaifeng_Zhang1">Kaifeng Zhang</a>.
      </p>
      <p class="timeline__meta">*Equal contribution.</p>
    </div>
  </article>

  <article class="publication">
    <div class="publication__media">
      <video autoplay loop muted playsinline preload="metadata" aria-label="RoboTac visuotactile simulation teaser video">
        <source src="assets/videos/robotac_teaser.mp4" type="video/mp4">
      </video>
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--review">Under Review</span>
      </div>
      <h3>RoboTac: Scalable Visuotactile Simulation for Contact-Rich Manipulation</h3>
      <p>
        <strong>Dongyu Luo</strong>,
        <a href="https://colinyu1.github.io/">Kelin Yu</a>,
        <a href="https://ruohangao.github.io/">Ruohan Gao</a>.
      </p>
    </div>
  </article>

  <article class="publication">
    <div class="publication__media">
      <img src="images/teaser_0.png" alt="ControlTac tactile image generation teaser">
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--corl">CoRL 2026</span>
        <span class="badge badge--workshop">ICCV CDEL Workshop <span>(Oral), 2025</span></span>
      </div>
      <h3>ControlTac: Scaling Tactile Data with Physically Controlled Tactile Image Generation</h3>
      <p>
        <strong>Dongyu Luo*</strong>, <a href="https://colinyu1.github.io/">Kelin Yu*</a>,
        <a href="https://amirshahid.github.io/">Amir-Hossein Shahidzadeh</a>,
        <a href="https://users.umiacs.umd.edu/~fermulcm/">Cornelia Fermüller</a>,
        <a href="https://users.umiacs.umd.edu/~yiannis/">Yiannis Aloimonos</a>,
        <a href="https://ruohangao.github.io/">Ruohan Gao</a>.
      </p>
      <p class="publication__links">
        <a href="https://dongyuluo.github.io/controltac/">Project Page</a>
        <span>/</span>
        <a href="https://arxiv.org/pdf/2505.20498">Paper</a>
        <strong><span class="show_paper_citations" data="DhtAFkwAAAAJ:ALROH1vI_8AC"></span></strong>
      </p>
    </div>
  </article>
</section>

<section class="home-section" id="technical-reports">
  <div class="home-section__header">
    <h2>Technical Reports</h2>
  </div>

  <article class="publication publication--text">
    <div class="publication__aside">Sep 2024</div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--report">Technical Report</span>
        <span class="badge badge--workshop">arXiv:2409.13665</span>
      </div>
      <h3>DiffFluid: Plain Diffusion Models are Effective Predictors of Flow Dynamics</h3>
      <p>
        <strong>Dongyu Luo</strong>, Jianyu Wu, Jing Wang, Hairun Xie, Xiangyu Yue,
        <a href="https://scholar.google.com/citations?user=TJ4ihdkAAAAJ&amp;hl=en">Shixiang Tang</a>.
      </p>
      <p class="publication__links">
        <a href="https://arxiv.org/pdf/2409.13665">arXiv PDF</a>
        <span>/</span>
        <a href="https://scholar.google.com/citations?view_op=view_citation&hl=en&user=NHxZZQ0AAAAJ&citation_for_view=NHxZZQ0AAAAJ:WF5omc3nYNoC">Google Scholar</a>
      </p>
    </div>
  </article>
</section>

<section class="home-section home-section--timeline" id="challenges">
  <div class="home-section__header">
    <h2>Workshops &amp; Challenges</h2>
  </div>

  <div class="timeline">
    <div class="timeline__item">
      <time>IROS 2026</time>
      <div class="timeline__content">
        <strong class="timeline__institution">The Robotic Origami Challenge</strong>
        <span class="timeline__role">Challenge Organization &amp; Technical Deployment (CraftNet, Sharpa) · <a href="https://robotic-origami-challenge.github.io/">Challenge Website</a></span>
        <p class="timeline__desc">Co-organized and supported technical deployment for Sharpa's CraftNet visuotactile dexterous manipulation stack, benchmarking multi-fingered robotic hands on sequential paper-airplane folding against origami masters.</p>
      </div>
    </div>
    <div class="timeline__item">
      <time>CoRL 2026</time>
      <div class="timeline__content">
        <strong class="timeline__institution">The Child–Robot Dexterity Challenge</strong>
        <span class="timeline__role">Challenge Organization &amp; Live Deployment (SPIN Workshop, CraftNet, Sharpa) · <a href="https://spin-workshop.github.io/">Workshop Website</a></span>
        <p class="timeline__desc">Co-organized and deployed live CraftNet dexterous manipulation systems for the head-to-head child–robot manipulation benchmark at the 1st Workshop on Structured Physical Intelligence (SPIN).</p>
      </div>
    </div>
  </div>
</section>

<section class="home-section home-section--timeline" id="experience">
  <div class="home-section__header">
    <h2>Research Experience</h2>
  </div>

  <div class="timeline">
    <div class="timeline__item">
      <time>Jul 2026 – Present</time>
      <div class="timeline__content">
        <strong class="timeline__institution">Sharpa</strong>
        <span class="timeline__role">Research Intern</span>
        <span class="timeline__meta">Advisors: Prof. <a href="https://www.weiyuliu.com/">Weiyu Liu</a> and <a href="https://openreview.net/profile?id=~Kaifeng_Zhang1">Kaifeng Zhang</a> (Head of Academia)</span>
        <p class="timeline__desc">Developing online RL post-training methods from hands-on human physical help (<em>Upaya</em>), building integrated visuotactile dexterous manipulation workflows and challenge deployments (<em>CraftNet</em>), and designing agentic real-to-sim-to-real pipelines.</p>
      </div>
    </div>
    <div class="timeline__item">
      <time>Jan 2025 – Present</time>
      <div class="timeline__content">
        <strong class="timeline__institution">University of Maryland, College Park</strong>
        <span class="timeline__role">Research Intern · Multisensory Machine Intelligence Lab</span>
        <span class="timeline__meta">Advisors: Prof. <a href="https://ruohangao.github.io/">Ruohan Gao</a> and <a href="https://colinyu1.github.io/">Kelin Yu</a></span>
        <p class="timeline__desc">Developed <em>ControlTac</em>, a physics-guided tactile image generation framework conditioned on contact force and pose, and <em>RoboTac</em>, a scalable physics-and-rendering decoupled visuotactile simulation pipeline.</p>
      </div>
    </div>
    <div class="timeline__item">
      <time>Apr 2024 – Dec 2024</time>
      <div class="timeline__content">
        <strong class="timeline__institution">Shanghai Artificial Intelligence Laboratory</strong>
        <span class="timeline__role">Research Intern</span>
        <span class="timeline__meta">Advisors: Prof. <a href="https://scholar.google.com/citations?user=pw_0Z_UAAAAJ&amp;hl=en">Wanli Ouyang</a> and Dr. <a href="https://scholar.google.com/citations?user=TJ4ihdkAAAAJ&amp;hl=en">Shixiang Tang</a></span>
        <p class="timeline__desc">Investigated physics-informed neural networks and neural operators for solving PDEs, and developed <em>DiffFluid</em>, a plain diffusion-based predictor for fluid dynamics modeling.</p>
      </div>
    </div>
  </div>
</section>

<section class="home-section home-section--timeline" id="education">
  <div class="home-section__header">
    <h2>Education</h2>
  </div>

  <div class="timeline">
    <!--
    <div class="timeline__item">
      <time>Fall 2027 –</time>
      <div class="timeline__content">
        <strong class="timeline__institution">National University of Singapore</strong>
        <span class="timeline__role">Incoming Ph.D. Student in Computer Science</span>
        <span class="timeline__meta">Advisor: Prof. <a href="https://www.weiyuliu.com/">Weiyu Liu</a></span>
      </div>
    </div>
    -->
    <div class="timeline__item">
      <time>Sep 2022 – Aug 2026</time>
      <div class="timeline__content">
        <strong class="timeline__institution">The University of Hong Kong</strong>
        <span class="timeline__role">B.Sc. in Decision Analytics · Top 3 · First Class Honours · Dean’s Honours List</span>
      </div>
    </div>
    <div class="timeline__item">
      <time>Jan 2025 – May 2025</time>
      <div class="timeline__content">
        <strong class="timeline__institution">University of Maryland, College Park</strong>
        <span class="timeline__role">Exchange Student</span>
        <span class="timeline__meta">Advisor: Prof. <a href="https://ruohangao.github.io/">Ruohan Gao</a></span>
      </div>
    </div>
  </div>
</section>

<section class="home-section home-section--timeline" id="service">
  <div class="home-section__header">
    <h2>Academic Service</h2>
  </div>

  <div class="service-list">
    <div class="service-item">
      <span class="service-item__label">Conference Reviewer</span>
      <p>CoRL 2026, ICLR 2026, ECCV 2026, ICCV 2025</p>
    </div>
    <div class="service-item">
      <span class="service-item__label">Journal Reviewer</span>
      <p>IEEE Robotics and Automation Letters (RA-L)</p>
    </div>
  </div>
</section>
