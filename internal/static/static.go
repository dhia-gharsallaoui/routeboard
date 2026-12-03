// Package static loads dashboard routes from a YAML file, for endpoints
// that don't live behind a Kubernetes Ingress/HTTPRoute (bare VMs, LXCs,
// appliances).
package static

import (
	"fmt"
	"net/url"
	"os"
	"strings"
	"time"

	"gopkg.in/yaml.v3"

	"github.com/dhia/routeboard/internal/model"
)

type entry struct {
	Name        string `yaml:"name"`
	URL         string `yaml:"url"`
	Title       string `yaml:"title"`
	Description string `yaml:"description"`
	Group       string `yaml:"group"`
	Icon        string `yaml:"icon"`
	Order       int    `yaml:"order"`
	Health      *bool  `yaml:"health"`
	// HealthPath and HealthMethod mirror the routeboard.io/health-path and
	// routeboard.io/health-method annotations.
	HealthPath   string `yaml:"healthPath"`
	HealthMethod string `yaml:"healthMethod"`
}

type file struct {
	Routes []entry `yaml:"routes"`
}

// Load reads and validates a static routes file. Any invalid entry is a
// hard error: the caller is expected to treat it as fatal at startup.
func Load(path string) ([]*model.Route, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read static routes: %w", err)
	}
	var f file
	if err := yaml.Unmarshal(data, &f); err != nil {
		return nil, fmt.Errorf("parse static routes: %w", err)
	}
	if len(f.Routes) == 0 {
		return nil, fmt.Errorf("static routes file %s contains no routes", path)
	}

	seen := make(map[string]struct{}, len(f.Routes))
	routes := make([]*model.Route, 0, len(f.Routes))
	now := time.Now()

	for i, e := range f.Routes {
		if e.Name == "" {
			return nil, fmt.Errorf("static route #%d: name is required", i+1)
		}
		if _, dup := seen[e.Name]; dup {
			return nil, fmt.Errorf("static route %q: duplicate name", e.Name)
		}
		seen[e.Name] = struct{}{}
		if e.URL == "" {
			return nil, fmt.Errorf("static route %q: url is required", e.Name)
		}
		if u, err := url.Parse(e.URL); err != nil || u.Scheme == "" || u.Host == "" {
			return nil, fmt.Errorf("static route %q: invalid url %q", e.Name, e.URL)
		}

		healthPath, healthMethod, err := healthProbe(e)
		if err != nil {
			return nil, err
		}

		title := e.Title
		if title == "" {
			title = e.Name
		}
		group := e.Group
		if group == "" {
			group = "static"
		}

		routes = append(routes, &model.Route{
			ID:             "static/" + e.Name,
			Name:           e.Name,
			Namespace:      "static",
			Source:         model.SourceStatic,
			URL:            e.URL,
			Title:          title,
			Description:    e.Description,
			Icon:           e.Icon,
			Group:          group,
			Order:          e.Order,
			Health:         model.HealthUnknown,
			HealthDisabled: e.Health != nil && !*e.Health,
			HealthPath:     healthPath,
			HealthMethod:   healthMethod,
			CreatedAt:      now,
			UpdatedAt:      now,
		})
	}
	return routes, nil
}

// healthProbe validates the optional health path and method of an entry.
// Empty values are returned as-is so the health checker applies its defaults.
// Unlike annotations, which ignore bad values, a bad value here is an error:
// the file is read once at startup, so failing fast is the only feedback.
func healthProbe(e entry) (path, method string, err error) {
	if raw := strings.TrimSpace(e.HealthPath); raw != "" {
		// Validate the normalised value: parsing the raw one would read
		// "health:check" as a scheme and reject a perfectly valid path.
		path = model.NormalizeHealthPath(raw)
		u, perr := url.Parse(path)
		if perr != nil || u.Host != "" || u.Fragment != "" || strings.Contains(raw, "://") {
			return "", "", fmt.Errorf("static route %q: invalid healthPath %q (must be a path with an optional query, not a URL)", e.Name, e.HealthPath)
		}
	}

	if strings.TrimSpace(e.HealthMethod) != "" {
		method = model.NormalizeHealthMethod(e.HealthMethod)
		if method == "" {
			return "", "", fmt.Errorf("static route %q: invalid healthMethod %q (use HEAD, GET or OPTIONS)", e.Name, e.HealthMethod)
		}
	}

	return path, method, nil
}
