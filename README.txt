TAKU — THE WEB DEVELOPER EDITION
=================================

A black-and-white, magazine-style, multi-page portfolio for web design and
front-end development. It uses the same visual identity as the companion
Application Support / QA edition.

OPEN THE PORTFOLIO
------------------
Open index.html. This is the magazine-cover entrance.
Use the contents links to visit the separate pages.

PAGES
-----
index.html        Magazine cover
home.html         Oh, Hello There.
about.html        The Story So Far.
skills.html       Things in My Toolbox.
projects.html     I've Been Busy.
case-studies.html Let's Get Into It.
contact.html      Your Move.

INCLUDED PROJECT SOURCE FILES
-----------------------------
project-files/casa-bellavita/
  italian-restaurant-prototype.html
  casa-bellavita-entrance.png

project-files/crown-and-tress/
  index.html
  README.txt
  assets/ (video and image assets)

PROJECT ACCURACY NOTES
----------------------
Casa Bellavita is a front-end restaurant website concept. Its reservation
calls to action are not connected to a live booking system. Address, phone,
email and opening hours in the prototype are sample placeholders.

Crown & Tress is a front-end storefront prototype. The product names and
prices are sample data. The cart is held in page memory; checkout is demo
only and does not take payment. The custom enquiry email is a placeholder.
The inspiration image is sent separately rather than uploaded to a server.
The installment figures are display previews, not a payment integration.

PERSONAL DETAILS
----------------
Email: takujakarasi@icloud.com
LinkedIn: https://www.linkedin.com/in/taku-jakarasi/
GitHub: https://github.com/ttaku65

Education: B.Eng. in Computer Science, WSEI University
October 2022 – March 2026

DEPLOYMENT
----------
This portfolio is static HTML/CSS/JavaScript and can be deployed to GitHub
Pages or another static host. Keep the assets/ and project-files/ folders
in their existing locations so the images, videos and project demos load.


THIRD PROJECT ADDED — TYCHE BEAUTY BAR
The project-files/tyche-beauty-bar folder contains the supplied website and Node.js backend starter, including the logo, example environment file, and Express server. The portfolio now includes a project card and a detailed case study.

Important: TYCHE is a starter scaffold, not a live booking/payment service. Before launch it needs deployment and configuration, real Przelewy24 merchant credentials, Resend email configuration, live calendar availability, an admin dashboard, privacy/GDPR work, and end-to-end testing. See the project's README.md for the supplied setup notes.


INTERACTIVE PROJECT PREVIEWS
The Projects page now embeds each supplied website in an interactive preview frame:
- Casa Bellavita
- Crown & Tress Boutique
- TYCHE Beauty Bar

Visitors can interact with each preview inside the portfolio or open the full demo in a new tab. All project files are included in project-files/. These are front-end demonstrations; TYCHE's server-side booking/payment/email integrations are not deployed by GitHub Pages and are not live.

GITHUB PAGES DEPLOYMENT
This folder includes .github/workflows/pages.yml and .nojekyll. Upload the contents of this folder to the root of the public repository ttaku65/Taku-portfolio on the main branch. In GitHub, open Settings > Pages and select GitHub Actions as the build and deployment source. The workflow will publish the site after the files are pushed. The expected site URL is https://ttaku65.github.io/Taku-portfolio/ once Pages is enabled.
