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
    <h1>Dongyu Luo</h1>
    <p>
      I am a robotics researcher at <strong>Sharpa</strong>, working closely with Mr. <a href="https://alexkfzhang.github.io/">Kaifeng Zhang</a> and
      Prof. <a href="https://www.weiyuliu.com/">Weiyu Liu</a>.
      I also work closely with
      Mr. <a href="https://colinyu1.github.io/">Kelin Yu</a> and
      Prof. <a href="https://ruohangao.github.io/">Ruohan Gao</a> at the
      Multisensory Machine Intelligence Lab at the <strong>University of Maryland</strong>.
    </p>
    <p>
      I graduated from
      <strong>The University of Hong Kong</strong>. Previously, I conducted research at the
      <strong>Shanghai Artificial Intelligence Laboratory</strong>, and I am deeply grateful to
      Dr. <a href="https://scholar.google.com/citations?user=TJ4ihdkAAAAJ&amp;hl=en">Shixiang Tang</a>
      and Prof. <a href="https://scholar.google.com/citations?user=pw_0Z_UAAAAJ&amp;hl=en">Wanli Ouyang</a>
      for introducing me to research and guiding me through the early stages of my academic journey.
    </p>
    <p>
      My research interests primarily focus on <strong>Multisensory Intelligence</strong>,
      <strong>Dexterous Manipulation</strong>, and <strong>Robot Learning</strong>.
    </p>
    <p>
      I am always excited to connect and collaborate with people from diverse
      backgrounds. If you are interested in my work, feel free to reach out.
    </p>
    <div class="home-links" aria-label="Profile links">
      <a href="mailto:lewisluo@connect.hku.hk">Email</a>
      <a href="files/Dongyu_Luo_CV.pdf?v=9a9cf483">CV</a>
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
      <p class="publication__authors">
        <strong>Dongyu Luo</strong>, Xu Shi, Wensi Huang,
        <a href="https://www.weiyuliu.com/">Weiyu Liu</a>,
        <a href="https://alexkfzhang.github.io/">Kaifeng Zhang</a>.
      </p>
      <p class="publication__desc">
        We introduce Upaya, a real-world reinforcement learning paradigm that adapts deployed robot policies from brief hands-on human help without teleoperation hardware or action labels. When a rollout drifts toward failure, a human simply pauses execution to guide the arm, adjust the fingers, or reposition objects, producing verified state-preference pairs that reveal which states are preferable rather than how to act. Built on a frozen base policy, Upaya-RL converts these state preferences into critic value rankings and progress-based action guidance to learn residual action edits online.
      </p>
    </div>
  </article>

  <article class="publication">
    <div class="publication__media publication__media--cover">
      <video autoplay loop muted playsinline preload="metadata" aria-label="RoboTac vision-based tactile sensor simulation teaser video">
        <source src="assets/videos/robotac_teaser.mp4" type="video/mp4">
      </video>
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--review">Under Review</span>
      </div>
      <h3>RoboTac: Scalable Vision-Based Tactile Sensor Simulation for Contact-Rich Manipulation</h3>
      <p class="publication__authors">
        <strong>Dongyu Luo</strong>,
        <a href="https://colinyu1.github.io/">Kelin Yu</a>,
        <a href="https://ruohangao.github.io/">Ruohan Gao</a>.
      </p>
      <p class="publication__desc">
        We present a scalable vision-based tactile sensor simulation framework that decouples physically grounded elastomer contact dynamics from tactile appearance synthesis. On top of the shared contact physics, users can choose between two complementary rendering modes: a high-speed optical renderer for real-time throughput or a neural generative renderer for photorealistic, reference-guided sensor appearance. This modular design lets researchers flexibly trade off speed and visual realism when scaling tactile policy learning for contact-rich manipulation.
      </p>
      <p class="publication__links">
        <a href="https://dongyuluo.github.io/robotac/">Project Page</a>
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
      <p class="publication__authors">
        <strong>Dongyu Luo</strong>, <a href="https://colinyu1.github.io/">Kelin Yu</a>,
        <a href="https://amirshahid.github.io/">Amir-Hossein Shahidzadeh</a>,
        <a href="https://users.umiacs.umd.edu/~fermulcm/">Cornelia Fermüller</a>,
        <a href="https://users.umiacs.umd.edu/~yiannis/">Yiannis Aloimonos</a>,
        <a href="https://ruohangao.github.io/">Ruohan Gao</a>.
      </p>
      <p class="publication__desc">
        We propose a two-stage, physics-guided generative framework that synthesizes realistic tactile images conditioned on contact force and pose. This enables scalable tactile data generation to address data scarcity across downstream perception and manipulation tasks.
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

  <article class="publication">
    <div class="publication__media">
      <img src="images/simdiffpde_teaser.jpg" alt="SimDiffPDE diffusion baseline for solving partial differential equations">
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--report">Technical Report</span>
      </div>
      <h3>SimDiffPDE: Simple Diffusion Baselines for Solving Partial Differential Equations</h3>
      <p class="publication__authors">
        <strong>Dongyu Luo</strong>, Jianyu Wu, Qianhong Ma, Jing Wang, Hairun Xie, <a href="https://xyue.io/">Xiangyu Yue</a>, <a href="https://scholar.google.com/citations?user=pw_0Z_UAAAAJ&amp;hl=en">Wanli Ouyang</a>, Miao Zhang, <a href="https://scholar.google.com/citations?user=TJ4ihdkAAAAJ&amp;hl=en">Shixiang Tang</a>.
      </p>
      <p class="publication__desc">
        We reformulate general partial differential equation (PDE) solving as conditional generation with plain diffusion Transformers across regular grids, structured meshes, and point clouds. By introducing multi-scale noise and test-time ensembling, SimDiffPDE effectively captures both low- and high-frequency physical patterns across fluid dynamics and solid mechanics benchmarks.
      </p>
      <p class="publication__links">
        <a href="files/SimDiffPDE.pdf">Paper</a>
      </p>
    </div>
  </article>
</section>

<section class="home-section" id="selected-projects" aria-labelledby="projects-title">
  <div class="home-section__header">
    <h2 id="projects-title">Selected Projects</h2>
  </div>

  <article class="publication">
    <div class="publication__media">
      <img width="1774" height="887" src="images/intern-wing-wing.png" loading="lazy" alt="An input airfoil and four geometric parameters produce a new profile, shown on a 3D aircraft model.">
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--workshop">WAIC 2024</span>
      </div>
      <h3>Intern Wing-Wing</h3>
      <p class="publication__authors">Shanghai AI Lab &amp; COMAC</p>
      <p class="publication__desc">Wing-Wing generates supercritical airfoils from design parameters such as leading-edge radius and trailing-edge angle. Engineers can refine the profile interactively and inspect the result in 3D.</p>
      <p class="publication__links">
        <a href="https://wing-wing.intern-ai.org.cn/">Project Page</a>
        <a href="https://www.yicai.com/news/102401731.html" hreflang="zh">Yicai</a>
        <a href="http://sh.people.com.cn/n2/2024/1214/c134768-41075483.html" hreflang="zh">People’s Daily Online</a>
        <a href="https://www.sh.chinanews.com.cn/swzx/2024-07-06/126265.shtml" hreflang="zh">China News Network</a>
      </p>
    </div>
  </article>
</section>

<section class="home-section" id="challenges">
  <div class="home-section__header">
    <h2>Workshops &amp; Challenges</h2>
  </div>

  <article class="publication">
    <div class="publication__media publication__media--cover">
      <video autoplay loop muted playsinline preload="metadata" aria-label="Robotic Origami Challenge Sharpa CraftNet video">
        <source src="assets/videos/origami_teaser.mp4" type="video/mp4">
      </video>
    </div>
    <div class="publication__body">
      <div class="publication__badges">
        <span class="badge badge--workshop">IROS 2026</span>
        <span class="badge badge--workshop">CoRL 2026 · SPIN Workshop</span>
      </div>
      <h3>The Robotic Origami Challenge</h3>
      <p class="publication__authors">Sharpa</p>
      <p class="publication__desc">
        Trained and deployed challenge baselines based on Sharpa’s CraftNet, delivering the training dataset, baseline model, and on-site live demonstrations for the IROS 2026 Robotic Origami Challenge and CoRL 2026 SPIN Workshop.
      </p>
      <p class="publication__links">
        <a href="https://robotic-origami-challenge.github.io/">Robotic Origami Challenge (IROS 2026)</a>
        <span>/</span>
        <a href="https://spin-workshop.github.io/">SPIN Workshop &amp; Challenge (CoRL 2026)</a>
      </p>
    </div>
  </article>
</section>

<section class="home-section home-section--timeline" id="experience">
  <div class="home-section__header">
    <h2>Research Experience</h2>
  </div>

  <div class="timeline">
    <div class="timeline__item">
      <div class="timeline__logo-box">
        <img class="timeline__logo timeline__logo--light timeline__logo--sharpa" src="images/logo_sharpa.png" alt="Sharpa logo">
        <img class="timeline__logo timeline__logo--dark timeline__logo--sharpa" src="images/logo_sharpa_dark.png" alt="" aria-hidden="true">
      </div>
      <div class="timeline__content">
        <div class="timeline__head">
          <strong class="timeline__institution">Sharpa</strong>
          <time class="timeline__date">Jul 2026 – Present</time>
        </div>
        <span class="timeline__role">Research Intern</span>
        <span class="timeline__meta">Advisors: Mr. <a href="https://alexkfzhang.github.io/">Kaifeng Zhang</a> and Prof. <a href="https://www.weiyuliu.com/">Weiyu Liu</a></span>
      </div>
    </div>

    <div class="timeline__item">
      <div class="timeline__logo-box">
        <img class="timeline__logo timeline__logo--light timeline__logo--umd" src="images/logo_umd.png" alt="University of Maryland logo">
        <img class="timeline__logo timeline__logo--dark timeline__logo--umd" src="images/logo_umd_dark.png" alt="" aria-hidden="true">
      </div>
      <div class="timeline__content">
        <div class="timeline__head">
          <strong class="timeline__institution">UMD Multisensory Machine Intelligence Lab</strong>
          <time class="timeline__date">Jan 2025 – Present</time>
        </div>
        <span class="timeline__role">Research Intern</span>
        <span class="timeline__meta">Advisors: Prof. <a href="https://ruohangao.github.io/">Ruohan Gao</a> and Mr. <a href="https://colinyu1.github.io/">Kelin Yu</a></span>
      </div>
    </div>

    <div class="timeline__item">
      <div class="timeline__logo-box">
        <img class="timeline__logo timeline__logo--light timeline__logo--shlab" src="images/logo_shlab.png" alt="Shanghai AI Laboratory logo">
        <img class="timeline__logo timeline__logo--dark timeline__logo--shlab" src="images/logo_shlab_dark.png" alt="" aria-hidden="true">
      </div>
      <div class="timeline__content">
        <div class="timeline__head">
          <strong class="timeline__institution">Shanghai Artificial Intelligence Laboratory</strong>
          <time class="timeline__date">Apr 2024 – Dec 2024</time>
        </div>
        <span class="timeline__role">Research Intern</span>
        <span class="timeline__meta">Advisors: Prof. <a href="https://scholar.google.com/citations?user=pw_0Z_UAAAAJ&amp;hl=en">Wanli Ouyang</a> and Dr. <a href="https://scholar.google.com/citations?user=TJ4ihdkAAAAJ&amp;hl=en">Shixiang Tang</a></span>
      </div>
    </div>
  </div>
</section>

<section class="home-section home-section--timeline" id="education">
  <div class="home-section__header">
    <h2>Education</h2>
  </div>

  <div class="timeline">
    <div class="timeline__item">
      <div class="timeline__logo-box">
        <img class="timeline__logo timeline__logo--light timeline__logo--hku" src="images/logo_hku.png" alt="The University of Hong Kong logo">
        <img class="timeline__logo timeline__logo--dark timeline__logo--hku" src="images/logo_hku_dark.png" alt="" aria-hidden="true">
      </div>
      <div class="timeline__content">
        <div class="timeline__head">
          <strong class="timeline__institution">The University of Hong Kong</strong>
          <time class="timeline__date">Sep 2022 – Aug 2026</time>
        </div>
        <span class="timeline__role">Bachelor of Science · Top 3 · First Class Honours · Dean’s Honours List</span>
      </div>
    </div>

    <div class="timeline__item">
      <div class="timeline__logo-box">
        <img class="timeline__logo timeline__logo--light timeline__logo--umd" src="images/logo_umd.png" alt="University of Maryland logo">
        <img class="timeline__logo timeline__logo--dark timeline__logo--umd" src="images/logo_umd_dark.png" alt="" aria-hidden="true">
      </div>
      <div class="timeline__content">
        <div class="timeline__head">
          <strong class="timeline__institution">University of Maryland, College Park</strong>
          <time class="timeline__date">Jan 2025 – May 2025</time>
        </div>
        <span class="timeline__role">Exchange Student</span>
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
      <span class="service-item__label">Reviewer</span>
      <p>CoRL 2026 · ICLR 2026 · ECCV 2026 · ICCV 2025 · IEEE RA-L</p>
    </div>
  </div>
</section>
