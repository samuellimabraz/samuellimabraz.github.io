# Git Workflow for samuellimabraz.github.io

This document outlines the Git workflow for this project, which follows a development branch strategy with main branch deployments.

## Branches

- **main**: Production branch. The code on this branch is deployed to GitHub Pages.
- **develop**: Development branch where features are integrated before being promoted to production.
- **feature/\***: Feature branches for developing new features.
- **bugfix/\***: Bugfix branches for fixing issues.

## Workflow

### Starting New Work

1. Always start from the latest `develop` branch:
   ```bash
   git checkout develop
   git pull origin develop
   ```

2. Create a new branch for your work:
   ```bash
   # For a new feature
   git checkout -b feature/your-feature-name
   
   # For a bug fix
   git checkout -b bugfix/issue-description
   ```

3. Make your changes, commit regularly with descriptive commit messages:
   ```bash
   git add .
   git commit -m "Descriptive message about the changes"
   ```

### Submitting Changes

1. Push your branch to GitHub:
   ```bash
   git push origin feature/your-feature-name
   ```

2. Create a Pull Request (PR) to merge your branch into `develop`.

3. After code review and approval, merge your PR into the `develop` branch.

### Deploying to Production

1. Create a PR from `develop` to `main` when you're ready to deploy:
   ```bash
   # From the develop branch
   git checkout develop
   git pull origin develop
   
   # Create a PR from develop to main using GitHub interface
   ```

2. After review, merge the PR into `main` through the GitHub interface.

3. Once merged into `main`, the deployment workflow will automatically trigger and deploy your site to GitHub Pages.

4. You can also trigger a manual deployment from the Actions tab if needed.

## CI/CD Pipelines

This project uses three GitHub Actions workflows:

1. **Check** (`.github/workflows/check.yml`):
   - Checks types and lint, runs the unit tests, builds the site and tests it in Chromium, Firefox and WebKit
   - Called by the other two, and it can also be started by hand

2. **Test Build** (`.github/workflows/test-build.yml`):
   - Triggered on pushes and PRs to the `develop` branch
   - Runs Check and does not deploy the site

3. **Deploy to GitHub Pages** (`.github/workflows/deploy.yml`):
   - Triggered when changes are pushed to the `main` branch
   - Runs Check first, and only publishes the files that passed it

## GitHub Pages Configuration

GitHub Pages for this repository is configured to:

1. Deploy only from the `main` branch
2. Use GitHub Actions as the source, in Settings, Pages, Build and deployment. With "Deploy from a branch" GitHub would also publish the files of `main` as they are, before the tests finish
3. Enforce environment protection rules on the `github-pages` environment
4. Use the domain `samuelbraz.com`, set in Settings, Pages, Custom domain. No `CNAME` file is needed with this source

The DNS records of the domain are in Cloudflare, all of them as "DNS only": four `A` and four `AAAA` records of GitHub Pages for `samuelbraz.com`, and a `CNAME` from `www` to `samuellimabraz.github.io`. GitHub sends the addresses at `samuellimabraz.github.io` to the domain.

## Best Practices

- Never commit directly to `main` or `develop` branches
- Keep your commits small and focused
- Write descriptive commit messages
- Update documentation when necessary
- Request reviews before merging PRs
- Regularly pull the latest changes from `develop` to your feature branch 